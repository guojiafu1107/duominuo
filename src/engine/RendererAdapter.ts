import * as PIXI from 'pixi.js';
import { CANVAS_WIDTH, CANVAS_HEIGHT, DOMINO_COLORS, DOMINO_WIDTH, DOMINO_HEIGHT } from '../utils/constants';

export class RendererAdapter {
  app!: PIXI.Application;
  private _worldContainer!: PIXI.Container;
  private _bgLayer!: PIXI.Container;
  private _mechanismLayer!: PIXI.Container;
  private _dominoLayer!: PIXI.Container;
  private _effectLayer!: PIXI.Container;
  private _gridGraphics!: PIXI.Graphics;
  private _previewGraphics!: PIXI.Graphics;
  private _sprites: Map<string, PIXI.Sprite> = new Map();
  private _dominoTexture: PIXI.Texture | null = null;
  private _ballTexture: PIXI.Texture | null = null;
  private _showGrid: boolean = true;

  async init(container: HTMLElement) {
    this.app = new PIXI.Application({
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      backgroundColor: 0x16213e,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });

    // 关键：让 canvas CSS 尺寸适配容器，防止溢出；禁用其事件让上层交互层处理
    const canvas = this.app.view as HTMLCanvasElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.position = 'absolute';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.pointerEvents = 'none'; // 穿透，由 React 交互层处理
    container.appendChild(canvas);

    // 创建层级容器
    this._worldContainer = new PIXI.Container();
    this._bgLayer = new PIXI.Container();
    this._mechanismLayer = new PIXI.Container();
    this._dominoLayer = new PIXI.Container();
    this._effectLayer = new PIXI.Container();

    this._worldContainer.addChild(this._bgLayer);
    this._worldContainer.addChild(this._mechanismLayer);
    this._worldContainer.addChild(this._dominoLayer);
    this._worldContainer.addChild(this._effectLayer);
    this.app.stage.addChild(this._worldContainer);

    // 网格图形
    this._gridGraphics = new PIXI.Graphics();
    this._bgLayer.addChild(this._gridGraphics);
    this.drawGrid();

    // 预览图形
    this._previewGraphics = new PIXI.Graphics();
    this._bgLayer.addChild(this._previewGraphics);

    // 生成纹理
    this.generateTextures();

    return this.app;
  }

  private generateTextures() {
    // 骨牌纹理
    const dominoCanvas = document.createElement('canvas');
    dominoCanvas.width = 20;
    dominoCanvas.height = 90;
    const dCtx = dominoCanvas.getContext('2d')!;
    dCtx.fillStyle = '#ffffff';
    dCtx.fillRect(0, 0, 20, 90);
    dCtx.fillStyle = '#000000';
    dCtx.beginPath();
    dCtx.ellipse(10, 5, 8, 4, 0, 0, Math.PI * 2);
    dCtx.fill();
    dCtx.beginPath();
    dCtx.ellipse(10, 85, 8, 4, 0, 0, Math.PI * 2);
    dCtx.fill();
    const dTex = PIXI.Texture.from(dominoCanvas);
    this._dominoTexture = dTex as PIXI.Texture;

    // 小球纹理
    const ballCanvas = document.createElement('canvas');
    ballCanvas.width = 32;
    ballCanvas.height = 32;
    const bCtx = ballCanvas.getContext('2d')!;
    bCtx.fillStyle = '#ffffff';
    bCtx.beginPath();
    bCtx.arc(16, 16, 14, 0, Math.PI * 2);
    bCtx.fill();
    const bTex = PIXI.Texture.from(ballCanvas);
    this._ballTexture = bTex as PIXI.Texture;
  }

  drawGrid(gridSize: number = 50) {
    this._gridGraphics.clear();
    if (!this._showGrid) return;
    this._gridGraphics.lineStyle(1, 0x2a3a5a, 0.3);

    for (let x = 0; x <= CANVAS_WIDTH; x += gridSize) {
      this._gridGraphics.moveTo(x, 0);
      this._gridGraphics.lineTo(x, CANVAS_HEIGHT);
    }
    for (let y = 0; y <= CANVAS_HEIGHT; y += gridSize) {
      this._gridGraphics.moveTo(0, y);
      this._gridGraphics.lineTo(CANVAS_WIDTH, y);
    }
  }

  setGridVisible(visible: boolean) {
    this._showGrid = visible;
    this.drawGrid();
  }

  createDominoSprite(
    id: string,
    x: number,
    y: number,
    angle: number = 0,
    colorType: string = 'normal'
  ): PIXI.Sprite {
    if (!this._dominoTexture) return new PIXI.Sprite(PIXI.Texture.WHITE);

    const sprite = new PIXI.Sprite(this._dominoTexture);
    sprite.anchor.set(0.5, 0.5);
    sprite.x = x;
    sprite.y = y;
    sprite.rotation = angle;
    sprite.width = DOMINO_WIDTH;
    sprite.height = DOMINO_HEIGHT;
    (sprite as any)._entityLabel = id;

    const tint = DOMINO_COLORS[colorType] ?? DOMINO_COLORS.normal;
    sprite.tint = tint;

    this._sprites.set(id, sprite);
    this._dominoLayer.addChild(sprite);
    return sprite;
  }

  createBallSprite(
    id: string,
    x: number,
    y: number,
    radius: number = 15
  ): PIXI.Sprite {
    if (!this._ballTexture) return new PIXI.Sprite(PIXI.Texture.WHITE);
    const sprite = new PIXI.Sprite(this._ballTexture);
    sprite.anchor.set(0.5, 0.5);
    sprite.x = x;
    sprite.y = y;
    sprite.width = radius * 2;
    sprite.height = radius * 2;
    (sprite as any)._entityLabel = id;
    sprite.tint = 0xffd93d;
    this._sprites.set(id, sprite);
    this._mechanismLayer.addChild(sprite);
    return sprite;
  }

  createMechanismSprite(
    id: string,
    x: number,
    y: number,
    width: number,
    height: number,
    angle: number = 0,
    color: number = 0x6b7280
  ): PIXI.Graphics {
    const gfx = new PIXI.Graphics();
    gfx.beginFill(color);
    gfx.drawRoundedRect(-width / 2, -height / 2, width, height, 3);
    gfx.endFill();
    gfx.x = x;
    gfx.y = y;
    gfx.rotation = angle;
    (gfx as any)._entityLabel = id;
    (gfx as any)._isMechanism = true;
    this._mechanismLayer.addChild(gfx);
    return gfx;
  }

  updateSprite(id: string, x: number, y: number, angle: number) {
    const sprite = this._sprites.get(id);
    if (sprite) {
      sprite.x = x;
      sprite.y = y;
      sprite.rotation = angle;
    }
  }

  removeSprite(id: string) {
    const sprite = this._sprites.get(id);
    if (sprite) {
      sprite.parent?.removeChild(sprite);
      sprite.destroy();
      this._sprites.delete(id);
    }
    // 也检查 graphics
    const mechanismLayer = this._mechanismLayer;
    for (let i = mechanismLayer.children.length - 1; i >= 0; i--) {
      const child = mechanismLayer.children[i];
      if ((child as any)._entityLabel === id) {
        mechanismLayer.removeChild(child);
        child.destroy();
      }
    }
  }

  clearAll() {
    while (this._dominoLayer.children.length > 0) {
      this._dominoLayer.removeChildAt(0);
    }
    while (this._mechanismLayer.children.length > 0) {
      this._mechanismLayer.removeChildAt(0);
    }
    while (this._effectLayer.children.length > 0) {
      this._effectLayer.removeChildAt(0);
    }
    this._sprites.clear();
  }

  showPreview(x: number, y: number, colorType: string = 'normal') {
    this._previewGraphics.clear();
    this._previewGraphics.lineStyle(2, 0xffffff, 0.5);
    const tint = DOMINO_COLORS[colorType] ?? DOMINO_COLORS.normal;
    this._previewGraphics.beginFill(tint, 0.3);
    this._previewGraphics.drawRect(
      x - DOMINO_WIDTH / 2,
      y - DOMINO_HEIGHT / 2,
      DOMINO_WIDTH,
      DOMINO_HEIGHT
    );
    this._previewGraphics.endFill();
  }

  hidePreview() {
    this._previewGraphics.clear();
  }

  spawnParticles(x: number, y: number, color: number = 0xffd700) {
    const particles: { gfx: PIXI.Graphics; vx: number; vy: number; life: number }[] = [];
    const count = 15;
    for (let i = 0; i < count; i++) {
      const gfx = new PIXI.Graphics();
      gfx.beginFill(color, 0.8);
      gfx.drawCircle(0, 0, Math.random() * 4 + 2);
      gfx.endFill();
      gfx.x = x;
      gfx.y = y;
      this._effectLayer.addChild(gfx);
      particles.push({
        gfx,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6 - 2,
        life: 30,
      });
    }

    // 简易粒子动画循环
    const animate = () => {
      let alive = false;
      for (const p of particles) {
        if (p.life <= 0) continue;
        p.life--;
        p.gfx.x += p.vx;
        p.gfx.y += p.vy;
        p.vy += 0.1;
        p.gfx.alpha = p.life / 30;
        if (p.life > 0) {
          alive = true;
        } else {
          this._effectLayer.removeChild(p.gfx);
          p.gfx.destroy();
        }
      }
      if (alive) requestAnimationFrame(animate);
    };
    animate();
  }

  setZoom(scale: number) {
    this._worldContainer.scale.set(scale);
  }

  setPan(x: number, y: number) {
    this._worldContainer.position.set(x, y);
  }

  get worldContainer() {
    return this._worldContainer;
  }

  resize(width: number, height: number) {
    this.app.renderer.resize(width, height);
  }

  destroy() {
    this.app.destroy(false, { children: true });
  }

  get dominoLayer() {
    return this._dominoLayer;
  }
  get bgLayer() {
    return this._bgLayer;
  }
  get effectLayer() {
    return this._effectLayer;
  }
  get mechanismLayer() {
    return this._mechanismLayer;
  }
}
