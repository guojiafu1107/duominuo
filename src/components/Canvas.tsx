import React, { useRef, useEffect, useCallback } from 'react';
import { DominoManager } from '../logic/DominoManager';
import { useGameStore } from '../store/useGameStore';
import { GRID_SIZE } from '../utils/constants';

interface CanvasProps {
  managerRef: React.MutableRefObject<DominoManager | null>;
}

export const GameCanvas: React.FC<CanvasProps> = ({ managerRef }) => {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const isPanningRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const unmountedRef = useRef(false);

  const {
    currentTool,
    placeDomino,
    removeEntity,
    zoom,
    setZoom,
    cameraPanX,
    cameraPanY,
    setCameraPan,
  } = useGameStore();

  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    // 重置 unmount 标记（StrictMode 双挂载时需要）
    unmountedRef.current = false;

    let manager: DominoManager | null = null;

    // 异步初始化引擎
    const bootstrap = async () => {
      try {
        console.log('[Canvas] 开始初始化 DominoManager...');
        manager = new DominoManager();
        await manager.init(container);
        console.log('[Canvas] DominoManager 初始化完成, unmounted:', unmountedRef.current);
        // 确保组件未卸载才赋值
        if (!unmountedRef.current) {
          managerRef.current = manager;
          console.log('[Canvas] manager 已赋值到 ref');
        } else {
          console.log('[Canvas] 已卸载，销毁 manager');
          manager.destroy();
        }
      } catch (err) {
        console.error('[Canvas] DominoManager 初始化失败:', err);
      }
    };
    bootstrap();

    return () => {
      console.log('[Canvas] 清理 effect, unmounted=true');
      unmountedRef.current = true;
      if (manager) {
        manager.destroy();
        managerRef.current = null;
      }
    };
  }, []);

  const getWorldPos = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasContainerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const screenX = clientX - rect.left;
      const screenY = clientY - rect.top;
      return {
        x: (screenX - cameraPanX) / zoom,
        y: (screenY - cameraPanY) / zoom,
      };
    },
    [cameraPanX, cameraPanY, zoom]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      console.log('[Canvas] onPointerDown 触发, button:', e.button, 'target:', (e.target as any).className);
      
      if (e.button !== 0 && e.button !== 1) return;

      e.preventDefault();
      lastMouseRef.current = { x: e.clientX, y: e.clientY };

      // 中键或 Ctrl+左键 = 平移
      if (e.button === 1 || e.ctrlKey || e.metaKey) {
        isPanningRef.current = true;
        return;
      }

      const wp = getWorldPos(e.clientX, e.clientY);
      console.log('[Canvas] worldPos:', wp.x, wp.y, 'tool:', currentTool);

      if (currentTool === 'select') {
        isDraggingRef.current = true;
      } else if (currentTool === 'domino') {
        console.log('[Canvas] 调用 placeDomino');
        placeDomino(wp.x, wp.y);
        console.log('[Canvas] placeDomino 调用完成');
      } else if (currentTool === 'eraser') {
        const store = useGameStore.getState();
        const entity = store.getDominoAt(wp.x, wp.y);
        if (entity) removeEntity(entity.id);
      }
    },
    [currentTool, getWorldPos, placeDomino, removeEntity]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (isPanningRef.current) {
        const dx = e.clientX - lastMouseRef.current.x;
        const dy = e.clientY - lastMouseRef.current.y;
        setCameraPan(cameraPanX + dx, cameraPanY + dy);
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
        return;
      }

      if (currentTool === 'domino' && e.buttons === 1) {
        const wp = getWorldPos(e.clientX, e.clientY);
        const store = useGameStore.getState();
        const lastDomino = store.entities[store.entities.length - 1];
        if (lastDomino) {
          const dx = wp.x - lastDomino.x;
          const dy = wp.y - lastDomino.y;
          if (Math.sqrt(dx * dx + dy * dy) > GRID_SIZE) {
            placeDomino(wp.x, wp.y);
          }
        }
      }
    },
    [currentTool, cameraPanX, cameraPanY, getWorldPos, setCameraPan, placeDomino]
  );

  const handlePointerUp = useCallback(() => {
    isDraggingRef.current = false;
    isPanningRef.current = false;
  }, []);

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        setZoom(Math.max(0.3, Math.min(3, zoom - e.deltaY * 0.001)));
      } else {
        setCameraPan(cameraPanX - e.deltaX, cameraPanY - e.deltaY);
      }
    },
    [zoom, cameraPanX, cameraPanY, setZoom, setCameraPan]
  );

  return (
    <div
      className="canvas-container"
      ref={canvasContainerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onWheel={handleWheel}
      onContextMenu={(e) => e.preventDefault()}
      style={{ touchAction: 'none' }}
    >
      <div className="canvas-hint">
        左键放置 | Ctrl+左键平移 | 滚轮缩放 | 中键平移
      </div>
    </div>
  );
};
