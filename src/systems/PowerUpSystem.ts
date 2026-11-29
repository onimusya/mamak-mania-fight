export const MAGNET_DURATION_MS = 5000;
export const FEVER_DURATION_MS = 6000;
export const FEVER_TRIGGER_COMBO = 20;
export const FEVER_REARM_STREAK_DELTA = 15;
export const MAGNET_PULL_RADIUS = 125;

export interface PowerUpUpdateResult {
  magnetEnded: boolean;
  feverEnded: boolean;
}

/**
 * Pure deterministic controller for Milo Dinosaur Food Magnet and Sambal Fever mode.
 */
export class PowerUpSystem {
  private magnetRemainingMs = 0;
  private feverRemainingMs = 0;
  private nextFeverCombo: number;

  readonly magnetDurationMs: number;
  readonly feverDurationMs: number;
  readonly feverTriggerCombo: number;

  constructor(
    magnetDurationMs = MAGNET_DURATION_MS,
    feverDurationMs = FEVER_DURATION_MS,
    feverTriggerCombo = FEVER_TRIGGER_COMBO,
  ) {
    this.magnetDurationMs = Math.max(100, Math.floor(magnetDurationMs));
    this.feverDurationMs = Math.max(100, Math.floor(feverDurationMs));
    this.feverTriggerCombo = Math.max(1, Math.floor(feverTriggerCombo));
    this.nextFeverCombo = this.feverTriggerCombo;
  }

  update(deltaMs: number): PowerUpUpdateResult {
    const dt = Math.max(0, Number.isFinite(deltaMs) ? deltaMs : 0);
    const wasMagnetActive = this.magnetRemainingMs > 0;
    const wasFeverActive = this.feverRemainingMs > 0;

    if (this.magnetRemainingMs > 0) {
      this.magnetRemainingMs = Math.max(0, this.magnetRemainingMs - dt);
    }
    if (this.feverRemainingMs > 0) {
      this.feverRemainingMs = Math.max(0, this.feverRemainingMs - dt);
    }

    return {
      magnetEnded: wasMagnetActive && this.magnetRemainingMs === 0,
      feverEnded: wasFeverActive && this.feverRemainingMs === 0,
    };
  }

  activateMagnet(): void {
    this.magnetRemainingMs = this.magnetDurationMs;
  }

  isMagnetActive(): boolean {
    return this.magnetRemainingMs > 0;
  }

  getMagnetSecondsLeft(): number {
    return Math.max(0, this.magnetRemainingMs / 1000);
  }

  /**
   * Triggers Sambal Fever when combo hits >= feverTriggerCombo (20).
   * Re-arms cleanly so it can trigger again after fever ends if the player
   * earns 15 more streak OR drops combo below 20 and rebuilds back to 20.
   */
  checkFeverTrigger(combo: number): boolean {
    const safeCombo = Math.max(0, Math.floor(combo));

    if (safeCombo < this.feverTriggerCombo) {
      this.nextFeverCombo = this.feverTriggerCombo;
      return false;
    }

    if (this.feverRemainingMs > 0) {
      return false;
    }

    if (safeCombo >= this.nextFeverCombo) {
      this.feverRemainingMs = this.feverDurationMs;
      this.nextFeverCombo = safeCombo + FEVER_REARM_STREAK_DELTA;
      return true;
    }

    return false;
  }

  isFeverActive(): boolean {
    return this.feverRemainingMs > 0;
  }

  getFeverSecondsLeft(): number {
    return Math.max(0, this.feverRemainingMs / 1000);
  }

  getScoreFactor(): number {
    return this.isFeverActive() ? 2 : 1;
  }

  reset(): void {
    this.magnetRemainingMs = 0;
    this.feverRemainingMs = 0;
    this.nextFeverCombo = this.feverTriggerCombo;
  }
}

export function canSpawnKopiO(lives: number, maxLives = 3): boolean {
  return lives > 0 && lives < maxLives;
}

export function canSpawnMiloDino(magnetActive: boolean): boolean {
  return !magnetActive;
}
