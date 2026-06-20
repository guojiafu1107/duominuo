import { Howl } from 'howler';

// 简化的音频管理器（使用 Web Audio API 生成音效）
class AudioManager {
  private _audioCtx: AudioContext | null = null;
  private _bgmPlaying: boolean = false;
  private _sfxEnabled: boolean = true;
  private _bgmEnabled: boolean = false;

  init() {
    try {
      this._audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch {
      console.warn('AudioContext not available');
    }
  }

  private _ensureCtx(): AudioContext | null {
    if (!this._audioCtx) this.init();
    if (this._audioCtx?.state === 'suspended') {
      this._audioCtx.resume();
    }
    return this._audioCtx;
  }

  playCollision(velocity: number) {
    if (!this._sfxEnabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const freq = 200 + Math.min(velocity * 20, 500);
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.15);
    osc.type = 'triangle';

    gain.gain.setValueAtTime(Math.min(velocity * 0.1, 0.3), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.15);
  }

  playChainComplete() {
    if (!this._sfxEnabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;

    // 胜利和弦音
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.12);
      osc.type = 'sine';
      gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + i * 0.12 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.4);
      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime + i * 0.12 + 0.4);
    });
  }

  playChainBreak() {
    if (!this._sfxEnabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(300, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.3);
    osc.type = 'sawtooth';
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
  }

  playClick() {
    if (!this._sfxEnabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.05);
  }

  toggleSfx() {
    this._sfxEnabled = !this._sfxEnabled;
    return this._sfxEnabled;
  }

  toggleBgm() {
    this._bgmEnabled = !this._bgmEnabled;
    return this._bgmEnabled;
  }

  get sfxEnabled() {
    return this._sfxEnabled;
  }
  get bgmEnabled() {
    return this._bgmEnabled;
  }
}

export const audioManager = new AudioManager();
