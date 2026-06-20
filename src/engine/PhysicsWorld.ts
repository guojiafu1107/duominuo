import Matter from 'matter-js';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  DOMINO_WIDTH,
  DOMINO_HEIGHT,
  DOMINO_DENSITY,
  DOMINO_FRICTION,
  DOMINO_RESTITUTION,
  FLOOR_FRICTION,
  GRAVITY_SCALE,
  FLOOR_THICKNESS,
} from '../utils/constants';

export interface PhysicsBodyOptions {
  isStatic?: boolean;
  density?: number;
  friction?: number;
  restitution?: number;
  collisionFilter?: Matter.ICollisionFilter;
  label?: string;
}

export class PhysicsWorld {
  engine: Matter.Engine;
  runner!: Matter.Runner;
  private _floor!: Matter.Body;
  private _cancelStep: number | null = null;

  constructor() {
    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: GRAVITY_SCALE, scale: 0.001 },
    });
  }

  init(canvasWidth: number = CANVAS_WIDTH, canvasHeight: number = CANVAS_HEIGHT) {
    // 创建静态地板
    this._floor = Matter.Bodies.rectangle(
      canvasWidth / 2,
      canvasHeight + FLOOR_THICKNESS / 2 - 2,
      canvasWidth * 2,
      FLOOR_THICKNESS,
      {
        isStatic: true,
        friction: FLOOR_FRICTION,
        label: 'floor',
        collisionFilter: { group: -1, category: 0x0001, mask: 0xffff },
      }
    );

    // 创建左右墙壁
    const leftWall = Matter.Bodies.rectangle(
      -FLOOR_THICKNESS / 2,
      canvasHeight / 2,
      FLOOR_THICKNESS,
      canvasHeight * 2,
      { isStatic: true, friction: 0.3, label: 'wall' }
    );
    const rightWall = Matter.Bodies.rectangle(
      canvasWidth + FLOOR_THICKNESS / 2,
      canvasHeight / 2,
      FLOOR_THICKNESS,
      canvasHeight * 2,
      { isStatic: true, friction: 0.3, label: 'wall' }
    );

    Matter.Composite.add(this.engine.world, [this._floor, leftWall, rightWall]);

    // 碰撞事件：动态骨牌撞到静态骨牌，动态化并施加推力
    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      for (const pair of event.pairs) {
        const a = pair.bodyA;
        const b = pair.bodyB;
        
        // 区分动态和静态方，对静态方动态化并施力
        const wake = (staticBody: Matter.Body, otherBody: Matter.Body) => {
          if (staticBody.label !== 'domino' || !staticBody.isStatic) return;
          Matter.Body.setStatic(staticBody, false);
          // 根据撞击方向施加角速度：otherBody撞过来的方向
          const dx = staticBody.position.x - otherBody.position.x;
          const dy = staticBody.position.y - otherBody.position.y;
          const pushDir = dx > 0 ? 1 : -1; // 远离撞击源
          Matter.Body.setAngularVelocity(staticBody, 0.15 * pushDir);
          // 给一点线速度
          Matter.Body.setVelocity(staticBody, { x: 2 * pushDir, y: 0 });
        };
        
        wake(a, b);
        wake(b, a);
      }
    });

    // 持续碰撞也处理（兜底，有些边缘情况）
    Matter.Events.on(this.engine, 'collisionActive', (event) => {
      for (const pair of event.pairs) {
        if (pair.bodyA.label === 'domino' && pair.bodyA.isStatic) {
          Matter.Body.setStatic(pair.bodyA, false);
          Matter.Body.setAngularVelocity(pair.bodyA, 0.1);
        }
        if (pair.bodyB.label === 'domino' && pair.bodyB.isStatic) {
          Matter.Body.setStatic(pair.bodyB, false);
          Matter.Body.setAngularVelocity(pair.bodyB, 0.1);
        }
      }
    });
  }

  createDominoBody(
    x: number,
    y: number,
    angle: number = 0,
    options: PhysicsBodyOptions = {}
  ): Matter.Body {
    const opts: Matter.IBodyDefinition = {
      density: DOMINO_DENSITY,
      friction: DOMINO_FRICTION,
      restitution: DOMINO_RESTITUTION,
      angle,
      label: 'domino',
      // 用静态保持站立，碰撞事件中动态化
      isStatic: true,
      frictionAir: 0.02,
      collisionFilter: {
        group: 0,
        category: 0x0002,
        mask: 0xffff,
      },
      ...options,
    };

    if (options.collisionFilter) {
      opts.collisionFilter = options.collisionFilter;
    }

    const body = Matter.Bodies.rectangle(x, y, DOMINO_WIDTH, DOMINO_HEIGHT, opts);
    Matter.Composite.add(this.engine.world, body);
    return body;
  }

  createStaticBody(
    x: number,
    y: number,
    width: number,
    height: number,
    angle: number = 0,
    options: PhysicsBodyOptions = {}
  ): Matter.Body {
    const body = Matter.Bodies.rectangle(x, y, width, height, {
      isStatic: true,
      friction: 0.8,
      angle,
      label: 'mechanism',
      collisionFilter: {
        group: 0,
        category: 0x0001,
        mask: 0xffff,
      },
      ...options,
    });
    Matter.Composite.add(this.engine.world, body);
    return body;
  }

  createBall(
    x: number,
    y: number,
    radius: number,
    options: PhysicsBodyOptions = {}
  ): Matter.Body {
    const body = Matter.Bodies.circle(x, y, radius, {
      density: 0.003,
      friction: 0.2,
      restitution: 0.6,
      label: 'ball',
      collisionFilter: {
        group: 0,
        category: 0x0004,
        mask: 0xffff,
      },
      ...options,
    });
    Matter.Composite.add(this.engine.world, body);
    return body;
  }

  createFan(x: number, y: number, strength: number): void {
    // 风扇是非物理对象，由逻辑层在 afterUpdate 中施力
    // 这里只做标记，实际逻辑在 DominoManager 中
    (this.engine.world as any).fanObjects = (this.engine.world as any).fanObjects || [];
    (this.engine.world as any).fanObjects.push({ x, y, strength, radius: 80 });
  }

  startRunner() {
    this.runner = Matter.Runner.create({
      isFixed: true,
      delta: 1000 / 60,
    });
    Matter.Runner.run(this.runner, this.engine);

    // @ts-ignore - Runner 内部使用 requestAnimationFrame 循环
    if (this.runner.enabled) {
      const loop = () => {
        if (this.runner.enabled) {
          Matter.Runner.tick(this.runner, this.engine, 1000 / 60);
          this._cancelStep = requestAnimationFrame(loop as unknown as FrameRequestCallback);
        }
      };
      Matter.Runner.stop(this.runner);
      (this.runner as any).enabled = true;
      loop();
    }
  }

  stopRunner() {
    if (this._cancelStep != null) {
      cancelAnimationFrame(this._cancelStep);
      this._cancelStep = null;
    }
    if (this.runner) {
      Matter.Runner.stop(this.runner);
    }
  }

  step(delta: number) {
    Matter.Engine.update(this.engine, delta);
  }

  setGravity(scale: number) {
    this.engine.gravity.y = scale;
    this.engine.gravity.scale = 0.001;
  }

  destroyBody(body: Matter.Body) {
    Matter.Composite.remove(this.engine.world, body);
  }

  clearWorld() {
    const bodies = Matter.Composite.allBodies(this.engine.world).filter(
      (b) => b.label !== 'floor' && b.label !== 'wall'
    );
    Matter.Composite.remove(this.engine.world, bodies);
    // Also clear constraints
    const constraints = Matter.Composite.allConstraints(this.engine.world);
    Matter.Composite.remove(this.engine.world, constraints);
  }

  get world() {
    return this.engine.world;
  }
}
