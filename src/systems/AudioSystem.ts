import type Phaser from 'phaser';
import type { GameMode } from '../types/game';
import { storageSystem } from './StorageSystem';

type BgmKey = 'bgm-mamak' | 'bgm-pasar-malam';

/**
 * ElevenLabs-powered Phaser Audio Engine for MAMAK MANIA.
 * Plays preloaded MP3 BGM (per mode) and SFX via Phaser's SoundManager,
 * with bulletproof browser autoplay-unlock handling and safe no-ops in Node/Vitest.
 */
export class AudioSystem {
  private soundManager: Phaser.Sound.BaseSoundManager | null = null;
  private activeBgm: Phaser.Sound.BaseSound | null = null;
  private activeBgmKey: BgmKey | null = null;
  private desiredBgmKey: BgmKey | null = null;

  private muted: boolean;
  private bgmPaused = false;
  private bossTempo = false;
  private globalListenersBound = false;

  constructor() {
    this.muted = storageSystem.isMuted();
  }

  attachSoundManager(manager: Phaser.Sound.BaseSoundManager): void {
    this.soundManager = manager;
    this.soundManager.mute = this.muted;
    this.soundManager.pauseOnBlur = false;

    this.soundManager.once('unlocked', () => {
      this.syncBgmPlayback();
    });

    this.bindGlobalUnlockListeners();
    this.syncBgmPlayback();
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    storageSystem.setMuted(this.muted);
    if (this.soundManager) {
      this.soundManager.mute = this.muted;
    }
    if (!this.muted) {
      this.unlock();
      this.syncBgmPlayback();
    }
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
    if (!this.soundManager) return;
    try {
      const unlockable = this.soundManager as unknown as {
        locked?: boolean;
        unlock?: () => void;
      };
      if (unlockable.locked && typeof unlockable.unlock === 'function') {
        unlockable.unlock();
      }
      const webAudio = this.soundManager as Phaser.Sound.WebAudioSoundManager;
      if (webAudio.context && webAudio.context.state === 'suspended') {
        void webAudio.context
          .resume()
          .then(() => {
            this.syncBgmPlayback();
          })
          .catch(() => {
            // Ignore autoplay restriction rejections safely.
          });
      } else {
        this.syncBgmPlayback();
      }
    } catch {
      // Ignore Web Audio errors in headless environments.
    }
  }

  startBgm(mode: GameMode = 'mamak'): void {
    const key: BgmKey = mode === 'pasar-malam' ? 'bgm-pasar-malam' : 'bgm-mamak';
    this.desiredBgmKey = key;
    this.bgmPaused = false;
    this.unlock();
    this.syncBgmPlayback();
  }

  stopBgm(): void {
    this.desiredBgmKey = null;
    this.bgmPaused = false;
    this.bossTempo = false;
    if (this.activeBgm) {
      try {
        this.activeBgm.stop();
        this.activeBgm.destroy();
      } catch {
        // Ignore cleanup errors.
      }
      this.activeBgm = null;
      this.activeBgmKey = null;
    }
  }

  setPaused(paused: boolean): void {
    this.bgmPaused = paused;
    if (!this.activeBgm) return;
    try {
      if (paused) {
        if (this.activeBgm.isPlaying) {
          this.activeBgm.pause();
        }
      } else if (this.activeBgm.isPaused) {
        this.activeBgm.resume();
      } else if (!this.activeBgm.isPlaying && this.desiredBgmKey) {
        this.syncBgmPlayback();
      }
    } catch {
      // Ignore transient pause/resume errors.
    }
  }

  setBossTempo(active: boolean): void {
    if (this.bossTempo === active) return;
    this.bossTempo = active;
    this.applyBgmRate();
  }

  playCatch(multiplier = 1): void {
    const rate = multiplier >= 5 ? 1.2 : multiplier >= 3 ? 1.12 : multiplier >= 2 ? 1.06 : 1.0;
    this.playSfx('sfx-catch', 0.65, rate);
  }

  playTehTarik(): void {
    this.playSfx('sfx-teh-tarik', 0.8, 1.0);
  }

  playDash(): void {
    this.playSfx('sfx-dash', 0.55, 1.05);
  }

  playMiss(): void {
    this.playSfx('sfx-miss', 0.55, 1.0);
  }

  playBombHit(volumeScale = 1.0): void {
    this.playSfx('sfx-bomb', 0.8 * volumeScale, volumeScale < 1 ? 1.08 : 1.0);
  }

  playBossWarning(): void {
    this.playSfx('sfx-boss-warning', 0.85, 1.0);
  }

  playButton(): void {
    this.playSfx('sfx-button', 0.55, 1.0);
  }

  playLocked(): void {
    this.playSfx('sfx-locked', 0.6, 1.0);
  }

  playUnlock(): void {
    this.playSfx('sfx-unlock', 0.85, 1.0);
  }

  playGameOver(): void {
    this.playSfx('sfx-gameover', 0.75, 1.0);
  }

  private playSfx(key: string, volume: number, rate = 1.0): void {
    if (this.muted || !this.soundManager) return;
    try {
      if (!this.soundManager.game?.cache?.audio?.exists(key)) {
        return;
      }
      const webAudio = this.soundManager as Phaser.Sound.WebAudioSoundManager;
      if (webAudio.context && webAudio.context.state === 'suspended') {
        void webAudio.context
          .resume()
          .then(() => {
            if (!this.muted) {
              this.soundManager?.play(key, { volume, rate });
            }
          })
          .catch(() => {
            // Ignore autoplay restriction rejections.
          });
        return;
      }
      this.soundManager.play(key, { volume, rate });
    } catch {
      // Ignore playback errors in headless environments.
    }
  }

  private syncBgmPlayback(): void {
    if (!this.soundManager || !this.desiredBgmKey || this.bgmPaused) {
      return;
    }

    const webAudio = this.soundManager as Phaser.Sound.WebAudioSoundManager;
    if (this.soundManager.locked || (webAudio.context && webAudio.context.state === 'suspended')) {
      return;
    }

    if (this.activeBgm && this.activeBgmKey === this.desiredBgmKey) {
      if (!this.activeBgm.isPlaying) {
        try {
          if (this.activeBgm.isPaused) {
            this.activeBgm.resume();
          } else {
            this.activeBgm.play({ loop: true, volume: 0.42 });
          }
          this.applyBgmRate();
        } catch {
          // Ignore playback errors.
        }
      }
      return;
    }

    // Switch tracks if needed
    if (this.activeBgm) {
      try {
        this.activeBgm.stop();
        this.activeBgm.destroy();
      } catch {
        // Ignore cleanup errors.
      }
      this.activeBgm = null;
      this.activeBgmKey = null;
    }

    try {
      if (!this.soundManager.game?.cache?.audio?.exists(this.desiredBgmKey)) {
        return;
      }
      const track = this.soundManager.add(this.desiredBgmKey, {
        loop: true,
        volume: 0.42,
      });
      track.play();
      this.activeBgm = track;
      this.activeBgmKey = this.desiredBgmKey;
      this.applyBgmRate();
    } catch {
      // Ignore playback errors in headless environments.
    }
  }

  private applyBgmRate(): void {
    if (!this.activeBgm) return;
    const rate = this.bossTempo ? 1.12 : 1.0;
    try {
      const soundWithRate = this.activeBgm as Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound;
      if (typeof soundWithRate.setRate === 'function') {
        soundWithRate.setRate(rate);
      }
    } catch {
      // Ignore rate change errors.
    }
  }

  private bindGlobalUnlockListeners(): void {
    if (this.globalListenersBound || typeof window === 'undefined') {
      return;
    }
    this.globalListenersBound = true;
    const onGesture = () => {
      this.unlock();
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
    window.addEventListener('touchstart', onGesture, { passive: true });
  }
}

export const audioSystem = new AudioSystem();
