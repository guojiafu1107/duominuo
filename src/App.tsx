import React, { useRef, useCallback } from 'react';
import { GameCanvas } from './components/Canvas';
import { Toolbar } from './components/Toolbar';
import { TopBar } from './components/TopBar';
import { DominoManager } from './logic/DominoManager';
import { ShareCodec } from './logic/shareCodec';
import { useGameStore } from './store/useGameStore';
import './App.css';

const App: React.FC = () => {
  const managerRef = useRef<DominoManager | null>(null);

  const handleTriggerChain = useCallback(() => {
    managerRef.current?.triggerChain();
  }, []);

  const handleReset = useCallback(() => {
    managerRef.current?.resetAll();
  }, []);

  const handleClear = useCallback(() => {
    managerRef.current?.clearAll();
  }, []);

  // 检查 URL 是否有分享码
  React.useEffect(() => {
    const shareCode = ShareCodec.loadFromUrl();
    if (shareCode) {
      const decoded = ShareCodec.decode(shareCode);
      if (decoded) {
        // 加载分享的布局
        const store = useGameStore.getState();
        const newEntities = decoded.map((d, i) => ({
          id: `shared_${Date.now()}_${i}`,
          x: d.x,
          y: d.y,
          angle: d.angle,
          type: d.type as any,
          color: d.type,
          isFallen: false,
        }));
        store.pushHistory();
        useGameStore.setState({
          entities: newEntities,
          totalDominoes: newEntities.length,
        });
      }
    }
  }, []);

  return (
    <div className="app">
      <TopBar
        onTriggerChain={handleTriggerChain}
        onReset={handleReset}
        onClear={handleClear}
      />
      <div className="main-area">
        <Toolbar />
        <GameCanvas managerRef={managerRef} />
      </div>
    </div>
  );
};

export default App;
