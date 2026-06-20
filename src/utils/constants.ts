/** 游戏常量配置 */

// 画布
export const CANVAS_WIDTH = 1600;
export const CANVAS_HEIGHT = 900;

// 物理参数
export const DOMINO_WIDTH = 16;
export const DOMINO_HEIGHT = 80;
export const DOMINO_DENSITY = 0.002;
export const DOMINO_FRICTION = 0.4;
export const DOMINO_RESTITUTION = 0.1;
export const FLOOR_FRICTION = 1.0;
export const GRAVITY_SCALE = 1.0;
export const GRAVITY_MIN = 0.2;
export const GRAVITY_MAX = 2.0;
export const FLOOR_THICKNESS = 20;

// 连锁检测
export const FALL_ANGLE = 0.25; // 弧度，更敏感
export const CHAIN_TIMEOUT = 5000; // ms，大幅放宽
export const ANGULAR_SPEED_THRESHOLD = 0.02;

// 骨牌间距（高度80，间距30确保倒下撞到）
export const DOMINO_SPACING = 30;
export const GRID_SIZE = 30;

// 历史
export const MAX_HISTORY = 50;

// 数量上限
export const MAX_DOMINOES = 1000;

// 颜色定义
export const DOMINO_COLORS: Record<string, number> = {
  normal: 0xff6b6b,
  giant: 0x4ecdc4,
  bouncy: 0xffd93d,
  bomb: 0xe74c3c,
  teleport: 0x9b59b6,
};

export const DOMINO_TYPES = ['normal', 'giant', 'bouncy', 'bomb', 'teleport'] as const;
export type DominoType = (typeof DOMINO_TYPES)[number];

export const TOOLS = ['select', 'domino', 'ramp', 'ball', 'eraser'] as const;
export type ToolType = (typeof TOOLS)[number];
