import { PhysicsWorld } from '../engine/PhysicsWorld';
import { RendererAdapter } from '../engine/RendererAdapter';
import { audioManager } from '../engine/AudioManager';
import { useGameStore } from '../store/useGameStore';
import type { DominoData } from '../store/useGameStore';
import {
  DOMINO_WIDTH,
  DOMINO_HEIGHT,
  FALL_ANGLE,
  CHAIN_TIMEOUT,
  ANGULAR_SPEED_THRESHOLD,
  DOMINO_SPACING,
} from '../utils/constants';
import Matter from 'matter-js';

/**
 * 管理物理世界、渲染、连锁检测的核心逻辑层
 */
export class DominoManager {
  physics: PhysicsWorld;
  renderer: RendererAdapter;
  private _prevEntityIds: Set<string> = new Set();
  private _chainTimer: number | null = null;
  private _lastFallTime: number = 0;
  private _isInitialized: boolean = false;
  private _animFrameId: number | null = null;
  constructor() {
    this.physics = new PhysicsWorld();
    this.renderer = new RendererAdapter();
  }

  async init(container: HTMLElement) {
    console.log('[DominoManager] init 开始, container:', container.className);
    audioManager.init();
    this.physics.init();
    this.physics.startRunner();
    console.log('[DominoManager] 物理引擎就绪，初始化渲染器...');
    await this.renderer.init(container);
    console.log('[DominoManager] 渲染器就绪, ver:', (this.renderer.app as any).renderer?.type);

    // 不再用 subscribe，改为渲染循环中主动轮询 store 状态
    this._isInitialized = true;
    console.log('[DominoManager] 启动渲染循环');
    this._startRenderLoop();
  }

  private _startRenderLoop() {
    const loop = () => {
      this._update();
      this._animFrameId = requestAnimationFrame(loop);
    };
    loop();
  }

  private _frameCount = 0;
  private _lastKnownIds: string = '';
  
  private _update() {
    this._frameCount++;
    
    // 每秒打印一次状态（调试用，稍后可移除）
    if (this._frameCount % 60 === 0) {
      const s = useGameStore.getState();
      console.log('[DominoManager] 帧:', this._frameCount, '实体:', s.entities.length);
    }

    // 每帧检查 store 是否有新实体
    const state = useGameStore.getState();
    const currentIds = state.entities.map(e => e.id).join(',');
    if (currentIds !== this._lastKnownIds) {
      console.log('[DominoManager] 检测到实体变化, ids:', currentIds);
      
      // 删除不存在的实体
      const newIdSet = new Set(state.entities.map(e => e.id));
      for (const id of this._prevEntityIds) {
        if (!newIdSet.has(id)) {
          this._removePhysicsBody(id);
          this.renderer.removeSprite(id);
        }
      }

      // 创建新实体
      for (const e of state.entities) {
        if (!this._prevEntityIds.has(e.id)) {
          this._createEntity(e);
        }
      }

      this._prevEntityIds = newIdSet;
      this._lastKnownIds = currentIds;

      // 同步网格、缩放等
      this.renderer.setGridVisible(state.showGrid);
      this.renderer.setZoom(state.zoom);
      this.renderer.setPan(state.cameraPanX, state.cameraPanY);
    }

    // 更新精灵位置
    const bodies = Matter.Composite.allBodies(this.physics.world);
    for (const e of state.entities) {
      const body = bodies.find((b) => (b as any)._entityId === e.id);
      if (body) {
        this.renderer.updateSprite(e.id, body.position.x, body.position.y, body.angle);
      }
    }

    // 连锁检测
    this._checkChain();
  }

  private _checkChain() {
    const state = useGameStore.getState();
    if (!state.isChainActive) return;

    const bodies = Matter.Composite.allBodies(this.physics.world);
    let newFallen = 0;

    for (const e of state.entities) {
      if (e.isFallen) continue;
      const body = bodies.find((b) => (b as any)._entityId === e.id);
      if (!body) continue;

      const angSpeed = Math.abs(body.angularSpeed);
      const isFallenByAngle = Math.abs(body.angle) > FALL_ANGLE;
      const isMoving = angSpeed > ANGULAR_SPEED_THRESHOLD;

      if (isFallenByAngle) {
        useGameStore.getState().markFallen(e.id);
        newFallen++;
        this._lastFallTime = Date.now();

        // 播放碰撞音效
        const vel = Math.abs(body.velocity.x) + Math.abs(body.velocity.y);
        if (vel > 0.5) {
          audioManager.playCollision(vel);
        }

        // 粒子特效
        this.renderer.spawnParticles(body.position.x, body.position.y);
      }
    }

    if (newFallen > 0) {
      const newCount = state.chainCount + newFallen;
      useGameStore.getState().chainUpdate(newCount);

      // 清除之前的超时计时器
      if (this._chainTimer) clearTimeout(this._chainTimer);

      // 设置新的超时检测
      this._chainTimer = window.setTimeout(() => {
        this._finishChain();
      }, CHAIN_TIMEOUT);
    }
  }

  private _finishChain() {
    const state = useGameStore.getState();
    const perfect = state.chainCount === state.totalDominoes;

    if (perfect) {
      audioManager.playChainComplete();
      // 大粒子庆祝
      for (let i = 0; i < 5; i++) {
        setTimeout(() => {
          this.renderer.spawnParticles(
            400 + Math.random() * 800,
            200 + Math.random() * 400,
            0xffd700
          );
        }, i * 200);
      }
    } else {
      audioManager.playChainBreak();
    }

    useGameStore.getState().chainEnd();
    this._chainTimer = null;
  }

  private _createEntity(e: ReturnType<typeof useGameStore.getState>['entities'][0]) {
    console.log('[DominoManager] 创建实体:', e.id, 'at', e.x, e.y);
    const body = this.physics.createDominoBody(e.x, e.y, e.angle, {
      label: 'domino',
    });
    (body as any)._entityId = e.id;
    this.renderer.createDominoSprite(e.id, e.x, e.y, e.angle, e.type);
    console.log('[DominoManager] 实体创建完成, 精灵数:', this.renderer['_sprites'].size);
  }

  private _createMechanism(m: ReturnType<typeof useGameStore.getState>['mechanisms'][0]) {
    if (m.type === 'ramp') {
      const body = this.physics.createStaticBody(
        m.x,
        m.y,
        m.width ?? 200,
        m.height ?? 20,
        m.angle
      );
      (body as any)._entityId = m.id;
      this.renderer.createMechanismSprite(
        m.id,
        m.x,
        m.y,
        m.width ?? 200,
        m.height ?? 20,
        m.angle,
        0x6b7280
      );
    } else if (m.type === 'ball') {
      const body = this.physics.createBall(m.x, m.y, m.radius ?? 15);
      (body as any)._entityId = m.id;
      this.renderer.createBallSprite(m.id, m.x, m.y, m.radius ?? 15);
    }
  }

  private _removePhysicsBody(id: string) {
    const bodies = Matter.Composite.allBodies(this.physics.world);
    const body = bodies.find((b) => (b as any)._entityId === id);
    if (body) {
      this.physics.destroyBody(body);
    }
  }

  triggerChain(startId?: string) {
    const state = useGameStore.getState();
    state.chainStart();

    const bodies = Matter.Composite.allBodies(this.physics.world);

    // 找到最左边或指定的骨牌
    let targetBody: Matter.Body | undefined;
    if (startId) {
      targetBody = bodies.find((b) => (b as any)._entityId === startId);
    } else {
      // 找最左边的未倒下骨牌
      let leftmostX = Infinity;
      for (const e of state.entities) {
        if (e.isFallen) continue;
        const body = bodies.find((b) => (b as any)._entityId === e.id);
        if (body && body.position.x < leftmostX) {
          leftmostX = body.position.x;
          targetBody = body;
        }
      }
    }

    if (!targetBody) return;

    // 静态改动态并施加推力
    Matter.Body.setStatic(targetBody, false);
    Matter.Body.setAngularVelocity(targetBody, 0.25);
    Matter.Body.setVelocity(targetBody, { x: 6, y: -2 });

    console.log('[DominoManager] 推倒触发, 骨牌:', (targetBody as any)._entityId);

    this._lastFallTime = Date.now();
  }

  resetAll() {
    // 先结束连锁
    if (this._chainTimer) {
      clearTimeout(this._chainTimer);
      this._chainTimer = null;
    }

    const state = useGameStore.getState();
    state.resetAll();

    // 重建物理世界
    this.physics.clearWorld();
    this.renderer.clearAll();
    this._prevEntityIds.clear();

    // 重新创建地板
    this.physics.init();

    // 重新创建所有实体
    for (const e of state.entities) {
      this._createEntity(e);
      this._prevEntityIds.add(e.id);
    }

    // 重新创建机制
    for (const m of state.mechanisms) {
      this._createMechanism(m);
    }
  }

  clearAll() {
    if (this._chainTimer) {
      clearTimeout(this._chainTimer);
      this._chainTimer = null;
    }
    useGameStore.getState().clearAll();
    this.physics.clearWorld();
    this.renderer.clearAll();
    this._prevEntityIds.clear();
    this.physics.init();
  }

  destroy() {
    if (this._animFrameId) cancelAnimationFrame(this._animFrameId);
    if (this._chainTimer) clearTimeout(this._chainTimer);
    this.physics.stopRunner();
    this.renderer.destroy();
  }

  /** 沿路径批量放置骨牌（骨牌刷） */
  placePath(points: { x: number; y: number }[]) {
    const state = useGameStore.getState();
    state.pushHistory();

    const newIds: string[] = [];
    const newEntities: DominoData[] = [];
    for (const pt of points) {
      const id = `domino_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      newIds.push(id);

      const body = this.physics.createDominoBody(pt.x, pt.y, 0, {
        label: 'domino',
      });
      (body as any)._entityId = id;
      this.renderer.createDominoSprite(id, pt.x, pt.y, 0, state.currentDominoType);
      this._prevEntityIds.add(id);

      newEntities.push({
        id,
        x: pt.x,
        y: pt.y,
        angle: 0,
        type: state.currentDominoType,
        color: state.currentDominoType,
        isFallen: false,
      });
    }
    const s = useGameStore.getState();
    useGameStore.setState({
      entities: [...s.entities, ...newEntities],
      totalDominoes: s.entities.length + newEntities.length,
    });
  }
}
