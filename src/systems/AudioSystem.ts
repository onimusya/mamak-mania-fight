import type Phaser from 'phaser';
import type { GameMode } from '../types/game';
import { storageSystem } from './StorageSystem';
import type { StoryVoiceKey } from './StorySystem';

type BgmKey = 'bgm-mamak' | 'bgm-pasar-malam';
type VoiceKey =
  | 'voice-order'
  | 'voice-tarik'
  | 'voice-amuk'
  | 'voice-aduh'
  | 'voice-fever'
  | 'voice-tip'
  | StoryVoiceKey;

const VOICE_PRIORITY: Record<VoiceKey, number> = {
  'voice-order': 1,
  'voice-tarik': 2,
  'voice-aduh': 3,
  'voice-tip': 3,
  'voice-amuk': 4,
  'voice-fever': 4,
  'voice-story-mamak-1': 5,
  'voice-story-mamak-2': 5,
  'voice-story-mamak-3': 5,
  'voice-story-pasar-1': 5,
  'voice-story-pasar-2': 5,
};

const BGM_VOLUME_NORMAL = 0.42;
const BGM_VOLUME_DUCKED = 0.14;

/**
 * ElevenLabs-powered Phaser Audio Engine for MAMAK MANIA.
 * Plays preloaded MP3 BGM (per mode), SFX, and Malaysian voice callouts via Phaser's SoundManager,
 * with bulletproof browser autoplay-unlock handling and safe no-ops in Node/Vitest.
 */
export class AudioSystem {
  private soundManager: Phaser.Sound.BaseSoundManager | null = null;
  private activeBgm: Phaser.Sound.BaseSound | null = null;
  private activeBgmKey: BgmKey | null = null;
  private desiredBgmKey: BgmKey | null = null;
  private activeVoice: Phaser.Sound.BaseSound | null = null;
  private activeVoicePriority = 0;

  private muted: boolean;
  private bgmPaused = false;
  private bgmDucked = false;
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
    this.stopVoice();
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
    if (this.activeVoice) {
      try {
        if (paused && this.activeVoice.isPlaying) {
          this.activeVoice.pause();
        } else if (!paused && this.activeVoice.isPaused) {
          this.activeVoice.resume();
        }
      } catch {
        // Ignore transient voice pause/resume errors.
      }
    }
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

  setBgmDucking(ducked: boolean): void {
    if (this.bgmDucked === ducked) return;
    this.bgmDucked = ducked;
    this.applyBgmVolume();
  }

  isVoicePlaying(): boolean {
    return Boolean(this.activeVoice && this.activeVoice.isPlaying);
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

  playMeow(): void {
    this.playSfx('sfx-meow', 0.72, 1.0);
  }

  playVoiceOrder(): void {
    this.playVoice('voice-order', 0.9);
  }

  playVoiceTarik(): void {
    this.playVoice('voice-tarik', 0.9);
  }

  playVoiceAmuk(): void {
    this.playVoice('voice-amuk', 0.9);
  }

  playVoiceAduh(): void {
    this.playVoice('voice-aduh', 0.9);
  }

  playVoiceFever(): void {
    this.playVoice('voice-fever', 0.9);
  }

  playVoiceTip(): void {
    this.playVoice('voice-tip', 0.92);
  }

  playStoryVoice(key: StoryVoiceKey): void {
    this.stopVoice();
    this.playVoice(key, 0.98);
  }

  stopVoice(): void {
    if (!this.activeVoice) return;
    try {
      this.activeVoice.stop();
      this.activeVoice.destroy();
    } catch {
      // Ignore cleanup errors.
    }
    this.activeVoice = null;
    this.activeVoicePriority = 0;
  }

  private playVoice(key: VoiceKey, volume = 0.9): void {
    if (this.muted || !this.soundManager) return;

    const priority = VOICE_PRIORITY[key];
    if (this.activeVoice && this.activeVoice.isPlaying) {
      if (priority <= this.activeVoicePriority) {
        return;
      }
      this.stopVoice();
    } else if (this.activeVoice) {
      this.stopVoice();
    }

    const startVoice = () => {
      if (this.muted || !this.soundManager) return;
      if (!this.soundManager.game?.cache?.audio?.exists(key)) return;
      if (this.activeVoice && this.activeVoice.isPlaying) {
        if (priority <= this.activeVoicePriority) {
          return;
        }
        this.stopVoice();
      }

      try {
        const voice = this.soundManager.add(key, { volume });
        this.activeVoice = voice;
        this.activeVoicePriority = priority;
        voice.once('complete', () => {
          if (this.activeVoice === voice) {
            this.activeVoice = null;
            this.activeVoicePriority = 0;
          }
          try {
            voice.destroy();
          } catch {
            // Ignore cleanup errors.
          }
        });
        voice.play();
      } catch {
        // Ignore playback errors in headless environments.
      }
    };

    try {
      const webAudio = this.soundManager as Phaser.Sound.WebAudioSoundManager;
      if (webAudio.context && webAudio.context.state === 'suspended') {
        void webAudio.context
          .resume()
          .then(() => {
            startVoice();
          })
          .catch(() => {
            // Ignore autoplay restriction rejections.
          });
        return;
      }
      startVoice();
    } catch {
      // Ignore playback errors in headless environments.
    }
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
            this.activeBgm.play({
              loop: true,
              volume: this.bgmDucked ? BGM_VOLUME_DUCKED : BGM_VOLUME_NORMAL,
            });
          }
          this.applyBgmVolume();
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
        volume: this.bgmDucked ? BGM_VOLUME_DUCKED : BGM_VOLUME_NORMAL,
      });
      track.play();
      this.activeBgm = track;
      this.activeBgmKey = this.desiredBgmKey;
      this.applyBgmVolume();
      this.applyBgmRate();
    } catch {
      // Ignore playback errors in headless environments.
    }
  }

  private applyBgmVolume(): void {
    if (!this.activeBgm) return;
    const volume = this.bgmDucked ? BGM_VOLUME_DUCKED : BGM_VOLUME_NORMAL;
    try {
      const soundWithVol = this.activeBgm as Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound;
      if (typeof soundWithVol.setVolume === 'function') {
        soundWithVol.setVolume(volume);
      }
    } catch {
      // Ignore volume change errors.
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
