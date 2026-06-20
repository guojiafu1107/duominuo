import React from 'react';
import { useGameStore } from '../store/useGameStore';
import { TOOLS, DOMINO_TYPES, DOMINO_COLORS, GRID_SIZE, GRAVITY_MIN, GRAVITY_MAX, GRAVITY_SCALE } from '../utils/constants';
import type { DominoType, ToolType } from '../utils/constants';

const toolIcons: Record<ToolType, string> = {
  select: '⊹',
  domino: '▯',
  ramp: '╱',
  ball: '●',
  eraser: '⌫',
};

const toolLabels: Record<ToolType, string> = {
  select: '选择',
  domino: '骨牌',
  ramp: '斜坡',
  ball: '小球',
  eraser: '删除',
};

export const Toolbar: React.FC = () => {
  const { currentTool, setTool, currentDominoType, setDominoType, gravityScale, setGravity } =
    useGameStore();

  return (
    <div className="toolbar">
      <div className="tool-section">
        <div className="section-title">工具</div>
        <div className="tool-buttons">
          {TOOLS.map((tool) => (
            <button
              key={tool}
              className={`tool-btn ${currentTool === tool ? 'active' : ''}`}
              onClick={() => setTool(tool)}
              title={toolLabels[tool]}
            >
              <span className="tool-icon">{toolIcons[tool]}</span>
              <span className="tool-label">{toolLabels[tool]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="tool-section">
        <div className="section-title">骨牌类型</div>
        <div className="type-buttons">
          {DOMINO_TYPES.map((type) => (
            <button
              key={type}
              className={`type-btn ${currentDominoType === type ? 'active' : ''}`}
              onClick={() => setDominoType(type)}
              style={{
                borderColor: currentDominoType === type ? '#' + DOMINO_COLORS[type].toString(16).padStart(6, '0') : 'transparent',
              }}
            >
              <span
                className="type-swatch"
                style={{ background: '#' + DOMINO_COLORS[type].toString(16).padStart(6, '0') }}
              />
              <span className="type-label">
                {type === 'normal'
                  ? '普通'
                  : type === 'giant'
                  ? '巨型'
                  : type === 'bouncy'
                  ? '弹性'
                  : type === 'bomb'
                  ? '爆炸'
                  : '传送'}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="tool-section">
        <div className="section-title">重力调节</div>
        <div className="gravity-control">
          <span className="gravity-label">🌙</span>
          <input
            type="range"
            min={GRAVITY_MIN * 100}
            max={GRAVITY_MAX * 100}
            value={gravityScale * 100}
            onChange={(e) => setGravity(Number(e.target.value) / 100)}
          />
          <span className="gravity-label">🌍</span>
        </div>
        <div className="gravity-value">{gravityScale.toFixed(2)}x</div>
      </div>
    </div>
  );
};
