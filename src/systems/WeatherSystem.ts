export const RAIN_FIRST_AT_MS = 28_000;
export const RAIN_INTERVAL_MS = 34_000;
export const RAIN_DURATION_MS = 9_000;
export const RAIN_WIND_ACCEL_X = 68;
export const RAIN_SCORE_FACTOR = 1.5;

export interface WeatherTickResult {
  started: boolean;
  ended: boolean;
  isRaining: boolean;
}

/**
 * Pure deterministic Hujan Lebat (Monsoon Rainstorm) state machine.
 * Periodically triggers a 9s rainstorm with alternating sideways wind (±68 px/s²)
 * and a 1.5x catch score multiplier.
 */
export class WeatherSystem {
  private raining = false;
  private remainingMs = 0;
  private nextRainAtMs = RAIN_FIRST_AT_MS;
  private windDir: 1 | -1 = 1;

  update(deltaMs: number, elapsedMs: number): WeatherTickResult {
    const safeDelta = Math.max(0, deltaMs);
    const safeElapsed = Math.max(0, elapsedMs);

    if (this.raining) {
      this.remainingMs = Math.max(0, this.remainingMs - safeDelta);
      if (this.remainingMs <= 0) {
        this.raining = false;
        this.remainingMs = 0;
        this.nextRainAtMs = safeElapsed + RAIN_INTERVAL_MS;
        this.windDir = this.windDir === 1 ? -1 : 1;
        return { started: false, ended: true, isRaining: false };
      }
      return { started: false, ended: false, isRaining: true };
    }

    if (safeElapsed >= this.nextRainAtMs) {
      this.raining = true;
      this.remainingMs = RAIN_DURATION_MS;
      return { started: true, ended: false, isRaining: true };
    }

    return { started: false, ended: false, isRaining: false };
  }

  isRaining(): boolean {
    return this.raining;
  }

  getWindAccelX(): number {
    return this.raining ? this.windDir * RAIN_WIND_ACCEL_X : 0;
  }

  getScoreFactor(): number {
    return this.raining ? RAIN_SCORE_FACTOR : 1.0;
  }

  getRemainingSeconds(): number {
    return this.raining ? Math.max(0, this.remainingMs / 1000) : 0;
  }

  reset(): void {
    this.raining = false;
    this.remainingMs = 0;
    this.nextRainAtMs = RAIN_FIRST_AT_MS;
    this.windDir = 1;
  }
}
