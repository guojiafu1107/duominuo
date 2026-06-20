import React from 'react';
import { useGameStore } from '../store/useGameStore';
import { audioManager } from '../engine/AudioManager';
import { ShareCodec } from '../logic/shareCodec';

interface TopBarProps {
  onTriggerChain: () => void;
  onReset: () => void;
  onClear: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onTriggerChain, onReset, onClear }) => {
  const {
    showGrid,
    setShowGrid,
    zoom,
    setZoom,
    undo,
    redo,
    historyIndex,
    history,
    chainCount,
    totalDominoes,
    isChainActive,
    entities,
  } = useGameStore();

  const [sfxOn, setSfxOn] = React.useState(true);

  const handleShare = () => {
    const code = ShareCodec.encode(entities);
    const url = ShareCodec.generateShareUrl(code);
    navigator.clipboard.writeText(url).then(() => {
      alert('分享链接已复制到剪贴板！');
    }).catch(() => {
      // 降级：显示分享码
      prompt('复制以下分享码：', code);
    });
  };

  const handleImport = () => {
    const code = prompt('请粘贴分享码：');
    if (!code) return;
    const decoded = ShareCodec.decode(code);
    if (!decoded) {
      alert('无效的分享码');
      return;
    }
    onClear();
    const store = useGameStore.getState();
    store.pushHistory();
    setTimeout(() => {
      const newEntities = decoded.map((d, i) => ({
        id: `import_${Date.now()}_${i}`,
        x: d.x,
        y: d.y,
        angle: d.angle,
        type: d.type as any,
        color: d.type,
        isFallen: false,
      }));
      const s = useGameStore.getState();
      useGameStore.setState({
        entities: newEntities,
        totalDominoes: newEntities.length,
      });
    }, 100);
  };

  const handleSfxToggle = () => {
    const on = audioManager.toggleSfx();
    setSfxOn(on);
  };

  return (
    <div className="top-bar">
      <div className="top-bar-left">
        <h1 className="game-title">🀄 多米诺骨牌</h1>
        <span className="domino-count">
          骨牌: {entities.length} | {isChainActive ? `连锁中: ${chainCount}/${totalDominoes}` : '待命'}
        </span>
        {!isChainActive && entities.length > 0 && (
          <span className={`chain-result ${chainCount === totalDominoes && chainCount > 0 ? 'perfect' : ''}`}>
            {chainCount > 0 && (chainCount === totalDominoes ? '✨ 完美连环!' : `连锁中断于 ${chainCount}`)}
          </span>
        )}
      </div>

      <div className="top-bar-center">
        <button className="action-btn primary" onClick={onTriggerChain} disabled={isChainActive || entities.length === 0}>
          🚀 推倒
        </button>
        <button className="action-btn" onClick={onReset} disabled={isChainActive}>
          🔄 重置
        </button>
        <button className="action-btn" onClick={onClear} disabled={isChainActive}>
          🗑 清空
        </button>

        <div className="divider" />

        <button className="action-btn" onClick={undo} disabled={historyIndex <= 0 || isChainActive}>
          ↩ 撤销
        </button>
        <button className="action-btn" onClick={redo} disabled={historyIndex >= history.length - 1 || isChainActive}>
          ↪ 重做
        </button>

        <div className="divider" />

        <button className="action-btn" onClick={() => setShowGrid(!showGrid)}>
          {showGrid ? '🔲 隐藏网格' : '🔳 显示网格'}
        </button>

        <div className="zoom-controls">
          <button className="action-btn" onClick={() => setZoom(zoom - 0.1)} disabled={zoom <= 0.3}>−</button>
          <span className="zoom-label">{Math.round(zoom * 100)}%</span>
          <button className="action-btn" onClick={() => setZoom(zoom + 0.1)} disabled={zoom >= 3}>+</button>
        </div>
      </div>

      <div className="top-bar-right">
        <button className="action-btn" onClick={handleSfxToggle}>
          {sfxOn ? '🔊 音效' : '🔇 静音'}
        </button>
        <button className="action-btn" onClick={handleShare}>
          📋 分享
        </button>
        <button className="action-btn" onClick={handleImport}>
          📥 导入
        </button>
      </div>
    </div>
  );
};
