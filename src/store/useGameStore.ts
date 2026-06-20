import { create } from 'zustand';
import type { DominoType, ToolType } from '../utils/constants';
import { GRID_SIZE, GRAVITY_SCALE, GRAVITY_MIN, GRAVITY_MAX, MAX_HISTORY } from '../utils/constants';

export interface DominoData {
  id: string;
  x: number;
  y: number;
  angle: number;
  type: DominoType;
  color: string;
  isFallen: boolean;
}

export interface MechanismData {
  id: string;
  type: 'ramp' | 'ball' | 'fan';
  x: number;
  y: number;
  angle: number;
  width?: number;
  height?: number;
  radius?: number;
  strength?: number;
}

export interface HistoryEntry {
  entities: DominoData[];
  mechanisms: MechanismData[];
}

interface GameState {
  currentTool: ToolType;
  currentDominoType: DominoType;
  gravityScale: number;

  entities: DominoData[];
  mechanisms: MechanismData[];

  isChainActive: boolean;
  chainCount: number;
  totalDominoes: number;

  history: HistoryEntry[];
  historyIndex: number;

  showGrid: boolean;
  zoom: number;
  cameraPanX: number;
  cameraPanY: number;

  setTool: (tool: ToolType) => void;
  setDominoType: (type: DominoType) => void;
  setGravity: (scale: number) => void;
  setShowGrid: (show: boolean) => void;
  setZoom: (zoom: number) => void;
  setCameraPan: (x: number, y: number) => void;

  placeDomino: (x: number, y: number) => void;
  removeEntity: (id: string) => void;
  moveEntity: (id: string, x: number, y: number) => void;
  rotateEntity: (id: string, angle: number) => void;

  chainStart: () => void;
  chainUpdate: (count: number) => void;
  chainEnd: () => void;
  markFallen: (id: string) => void;

  resetAll: () => void;
  undo: () => void;
  redo: () => void;
  pushHistory: () => void;

  clearAll: () => void;
  getDominoAt: (x: number, y: number, threshold?: number) => DominoData | undefined;
}

let _idCounter = 0;
const nextId = () => `domino_${++_idCounter}`;

function snapToGrid(v: number): number {
  return Math.round(v / GRID_SIZE) * GRID_SIZE;
}

function cloneEntities(entities: DominoData[]): DominoData[] {
  return entities.map((e) => ({ ...e }));
}

function cloneHistory(history: HistoryEntry[]): HistoryEntry[] {
  return history.map((h) => ({
    entities: cloneEntities(h.entities),
    mechanisms: h.mechanisms.map((m) => ({ ...m })),
  }));
}

export const useGameStore = create<GameState>((set, get) => {
  const _pushHistory = () => {
    const s = get();
    const entry: HistoryEntry = {
      entities: cloneEntities(s.entities),
      mechanisms: s.mechanisms.map((m) => ({ ...m })),
    };
    let newHistory: HistoryEntry[];
    if (s.historyIndex < s.history.length - 1) {
      newHistory = [...s.history.slice(0, s.historyIndex + 1), entry];
    } else {
      newHistory = [...s.history, entry];
    }
    if (newHistory.length > MAX_HISTORY) {
      newHistory = newHistory.slice(-MAX_HISTORY);
    }
    set({
      history: newHistory,
      historyIndex: newHistory.length - 1,
    });
  };

  return {
    currentTool: 'domino',
    currentDominoType: 'normal',
    gravityScale: GRAVITY_SCALE,

    entities: [],
    mechanisms: [],

    isChainActive: false,
    chainCount: 0,
    totalDominoes: 0,

    history: [],
    historyIndex: -1,

    showGrid: true,
    zoom: 1,
    cameraPanX: 0,
    cameraPanY: 0,

    setTool: (tool) => set({ currentTool: tool }),
    setDominoType: (type) => set({ currentDominoType: type }),
    setGravity: (scale) => set({ gravityScale: Math.max(GRAVITY_MIN, Math.min(GRAVITY_MAX, scale)) }),
    setShowGrid: (show) => set({ showGrid: show }),
    setZoom: (zoom) => set({ zoom: Math.max(0.3, Math.min(3, zoom)) }),
    setCameraPan: (x, y) => set({ cameraPanX: x, cameraPanY: y }),

    placeDomino: (x, y) => {
      const s = get();
      const newEntity: DominoData = {
        id: nextId(),
        x: snapToGrid(x),
        y: snapToGrid(y),
        angle: 0,
        type: s.currentDominoType,
        color: s.currentDominoType,
        isFallen: false,
      };

      // 先保存历史
      const histEntry: HistoryEntry = {
        entities: cloneEntities(s.entities),
        mechanisms: s.mechanisms.map((m) => ({ ...m })),
      };
      let newHistory: HistoryEntry[];
      if (s.historyIndex < s.history.length - 1) {
        newHistory = [...s.history.slice(0, s.historyIndex + 1), histEntry];
      } else {
        newHistory = [...s.history, histEntry];
      }
      if (newHistory.length > MAX_HISTORY) newHistory = newHistory.slice(-MAX_HISTORY);

      const newEntities = [...s.entities, newEntity];

      console.log('[Store] placeDomino: 新实体', newEntity.id, '坐标', newEntity.x, newEntity.y, '总数', newEntities.length);

      set({
        entities: newEntities,
        totalDominoes: newEntities.length,
        history: newHistory,
        historyIndex: newHistory.length - 1,
      });
    },

    removeEntity: (id) => {
      _pushHistory();
      const s = get();
      set({
        entities: s.entities.filter((e) => e.id !== id),
        mechanisms: s.mechanisms.filter((m) => m.id !== id),
        totalDominoes: s.entities.filter((e) => e.id !== id).length,
      });
    },

    moveEntity: (id, x, y) => {
      _pushHistory();
      const s = get();
      set({
        entities: s.entities.map((e) => (e.id === id ? { ...e, x, y } : e)),
      });
    },

    rotateEntity: (id, angle) => {
      _pushHistory();
      const s = get();
      set({
        entities: s.entities.map((e) => (e.id === id ? { ...e, angle } : e)),
      });
    },

    chainStart: () => set({ isChainActive: true, chainCount: 0, totalDominoes: get().entities.length }),
    chainUpdate: (count) => set({ chainCount: count }),
    chainEnd: () => set({ isChainActive: false }),

    markFallen: (id) => {
      const s = get();
      set({
        entities: s.entities.map((e) => (e.id === id ? { ...e, isFallen: true } : e)),
      });
    },

    resetAll: () => {
      const s = get();
      set({
        entities: s.entities.map((e) => ({ ...e, isFallen: false })),
        isChainActive: false,
        chainCount: 0,
      });
    },

    pushHistory: () => _pushHistory(),

    undo: () => {
      const s = get();
      if (s.historyIndex <= 0) return;
      const newIndex = s.historyIndex - 1;
      const entry = s.history[newIndex];
      if (!entry) return;
      set({
        entities: cloneEntities(entry.entities),
        mechanisms: entry.mechanisms.map((m) => ({ ...m })),
        historyIndex: newIndex,
        totalDominoes: entry.entities.length,
        isChainActive: false,
        chainCount: 0,
      });
    },

    redo: () => {
      const s = get();
      if (s.historyIndex >= s.history.length - 1) return;
      const newIndex = s.historyIndex + 1;
      const entry = s.history[newIndex];
      if (!entry) return;
      set({
        entities: cloneEntities(entry.entities),
        mechanisms: entry.mechanisms.map((m) => ({ ...m })),
        historyIndex: newIndex,
        totalDominoes: entry.entities.length,
        isChainActive: false,
        chainCount: 0,
      });
    },

    clearAll: () => {
      _pushHistory();
      set({ entities: [], mechanisms: [], totalDominoes: 0, isChainActive: false, chainCount: 0 });
    },

    getDominoAt: (x, y, threshold = 30) => {
      const s = get();
      const tx = (x - s.cameraPanX) / s.zoom;
      const ty = (y - s.cameraPanY) / s.zoom;
      let closest: DominoData | undefined;
      let minDist = threshold;
      for (const e of s.entities) {
        const dx = e.x - tx;
        const dy = e.y - ty;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < minDist) {
          minDist = dist;
          closest = e;
        }
      }
      return closest;
    },
  };
});
