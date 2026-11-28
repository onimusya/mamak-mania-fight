import { storageSystem } from './StorageSystem';

type OscillatorWave = 'square' | 'triangle' | 'sawtooth' | 'sine';

interface AudioContextCtor {
  new (): AudioContext;
}

// Upbeat 16-bit Malaysian-arcade pentatonic melody (Hz, 0 = rest)
const BGM_LEAD_NOTES = [
  523.25, 0, 587.33, 659.25, 783.99, 0, 659.25, 587.33,
  523.25, 659.25, 783.99, 880.0, 783.99, 0, 659.25, 0,
  587.33, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
  587.33, 523.25, 440.0, 523.25, 587.33, 0, 523.25, 0,
];

const BGM_BASS_NOTES = [
  130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
  146.83, 0, 220.0, 0, 196.0, 0, 146.83, 0,
  174.61, 0, 220.0, 0, 196.0, 0, 246.94, 0,
  146.83, 0, 196.0, 0, 130.81, 0, 196.0, 0,
];

/**
 * Procedural 16-bit Web Audio API SFX & chiptune BGM engine.
 * Zero external audio assets; safe in Node/headless environments without AudioContext.
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted: boolean;
  private bgmPlaying = false;
  private bgmPaused = false;
  private bossTempo = false;
  private bgmStep = 0;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.muted = storageSystem.isMuted();
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    storageSystem.setMuted(this.muted);
    this.applyMasterGain();
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
      this.playButton();
    }
    return this.muted;
  }

  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {
          // Ignore autoplay restriction rejections safely.
        });
      }
    } catch {
      // Ignore Web Audio errors in headless environments.
    }
  }

  startBgm(): void {
    this.bgmPlaying = true;
    this.bgmPaused = false;
    this.restartBgmScheduler();
  }

  stopBgm(): void {
    this.bgmPlaying = false;
    this.bgmPaused = false;
    this.bossTempo = false;
    this.clearBgmTimer();
  }

  setPaused(paused: boolean): void {
    this.bgmPaused = paused;
  }

  setBossTempo(active: boolean): void {
    if (this.bossTempo === active) return;
    this.bossTempo = active;
    if (this.bgmPlaying) {
      this.restartBgmScheduler();
    }
  }

  playCatch(multiplier = 1): void {
    if (this.muted) return;
    const baseFreq = multiplier >= 5 ? 660 : multiplier >= 3 ? 587 : multiplier >= 2 ? 523 : 440;
    this.playTone(baseFreq, 'square', 0.06, 0.12, 0);
    this.playTone(baseFreq * 1.25, 'square', 0.08, 0.11, 0.05);
  }

  playTehTarik(): void {
    if (this.muted) return;
    // Shimmering golden froth arpeggio + soft pour noise
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 'triangle', 0.11, 0.14, idx * 0.055);
    });
    this.playNoise(0.18, 0.05, 0);
  }

  playDash(): void {
    if (this.muted) return;
    this.playSweep(320, 620, 'triangle', 0.09, 0.11);
    this.playNoise(0.08, 0.04, 0);
  }

  playMiss(): void {
    if (this.muted) return;
    this.playSweep(210, 120, 'triangle', 0.12, 0.09);
  }

  playBombHit(): void {
    if (this.muted) return;
    this.playNoise(0.24, 0.16, 0);
    this.playSweep(180, 48, 'sawtooth', 0.24, 0.14);
  }

  playBossWarning(): void {
    if (this.muted) return;
    // Urgent 16-bit arcade brassy warning siren
    this.playTone(392, 'square', 0.11, 0.14, 0);
    this.playTone(523.25, 'square', 0.11, 0.14, 0.13);
    this.playTone(392, 'square', 0.11, 0.14, 0.26);
    this.playTone(587.33, 'sawtooth', 0.2, 0.15, 0.39);
  }

  playButton(): void {
    if (this.muted) return;
    this.playTone(580, 'square', 0.045, 0.08, 0);
    this.playTone(760, 'square', 0.045, 0.07, 0.035);
  }

  playLocked(): void {
    if (this.muted) return;
    this.playTone(190, 'square', 0.06, 0.08, 0);
    this.playTone(150, 'square', 0.09, 0.08, 0.06);
  }

  playUnlock(): void {
    if (this.muted) return;
    // Joyful Malaysian-arcade celebration fanfare arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 'square', idx === notes.length - 1 ? 0.28 : 0.1, 0.11, idx * 0.065);
      this.playTone(freq * 0.5, 'triangle', 0.12, 0.08, idx * 0.065);
    });
  }

  playGameOver(): void {
    if (this.muted) return;
    const notes = [392.0, 349.23, 329.63, 261.63];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 'square', idx === 3 ? 0.3 : 0.13, 0.12, idx * 0.14);
    });
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      return this.ctx;
    }
    if (typeof window === 'undefined') {
      return null;
    }
    const win = window as unknown as {
      AudioContext?: AudioContextCtor;
      webkitAudioContext?: AudioContextCtor;
    };
    const Ctor = win.AudioContext ?? win.webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    try {
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.applyMasterGain();
      return this.ctx;
    } catch {
      this.ctx = null;
      this.masterGain = null;
      return null;
    }
  }

  private applyMasterGain(): void {
    if (!this.masterGain || !this.ctx) return;
    try {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.75, this.ctx.currentTime);
    } catch {
      // Ignore Web Audio state errors.
    }
  }

  private restartBgmScheduler(): void {
    this.clearBgmTimer();
    const stepMs = this.bossTempo ? 95 : 132;
    this.bgmTimer = setInterval(() => {
      if (!this.bgmPlaying || this.bgmPaused || this.muted) {
        return;
      }
      if (!this.ctx || this.ctx.state !== 'running') {
        return;
      }

      const idx = this.bgmStep % BGM_LEAD_NOTES.length;
      const lead = BGM_LEAD_NOTES[idx];
      const bass = BGM_BASS_NOTES[idx];
      const pitchShift = this.bossTempo ? 1.06 : 1;

      if (lead > 0) {
        this.playTone(lead * pitchShift, 'square', stepMs / 1000 * 0.75, 0.045, 0);
      }
      if (bass > 0) {
        this.playTone(
          bass * pitchShift,
          'triangle',
          stepMs / 1000 * 0.9,
          this.bossTempo ? 0.075 : 0.06,
          0,
        );
      }

      this.bgmStep = (this.bgmStep + 1) % BGM_LEAD_NOTES.length;
    }, stepMs);
  }

  private clearBgmTimer(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playTone(
    freq: number,
    wave: OscillatorWave,
    durationSec: number,
    volume: number,
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    try {
      const start = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(start);
      osc.stop(start + durationSec + 0.02);
    } catch {
      // Ignore transient Web Audio errors.
    }
  }

  private playSweep(
    startFreq: number,
    endFreq: number,
    wave: OscillatorWave,
    durationSec: number,
    volume: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    try {
      const start = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(startFreq, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + durationSec);

      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(start);
      osc.stop(start + durationSec + 0.02);
    } catch {
      // Ignore transient Web Audio errors.
    }
  }

  private playNoise(durationSec: number, volume: number, delaySec = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    try {
      const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const gain = ctx.createGain();
      const start = ctx.currentTime + delaySec;
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

      source.connect(gain);
      gain.connect(this.masterGain);
      source.start(start);
      source.stop(start + durationSec + 0.02);
    } catch {
      // Ignore transient Web Audio errors.
    }
  }
}

export const audioSystem = new AudioSystem();
