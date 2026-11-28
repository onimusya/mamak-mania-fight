export type BossState = 'idle' | 'telegraph' | 'barrage' | 'cooldown';

export interface BossConfig {
  firstTriggerAtSec: number;
  intervalSec: number;
  telegraphDurationMs: number;
  barrageCount: number;
  barrageSpacingMs: number;
  cooldownDurationMs: number;
}

export interface BossThrowPlan {
  index: number;
  isBomb: boolean;
  isTehTarik: boolean;
  targetX: number;
}

export interface BossTickResult {
  state: BossState;
  previousState: BossState;
  stateChanged: boolean;
  throwsToSpawn: BossThrowPlan[];
}

export const DEFAULT_BOSS_CONFIG: BossConfig = {
  firstTriggerAtSec: 18,
  intervalSec: 24,
  telegraphDurationMs: 1500,
  barrageCount: 5,
  barrageSpacingMs: 260,
  cooldownDurationMs: 500,
};

const PLAYFIELD_MIN_TARGET_X = 64;
const PLAYFIELD_MAX_TARGET_X = 416;

/**
 * Pure deterministic state machine for the Angry Mamak Chef Boss Event.
 * Cycles: idle -> telegraph (1500ms) -> barrage (5 throws @ 260ms) -> cooldown -> idle.
 */
export class BossSystem {
  private readonly config: BossConfig;
  private readonly rng: () => number;

  private _state: BossState = 'idle';
  private _stateTimerMs = 0;
  private _nextTriggerAtSec: number;
  private _plan: BossThrowPlan[] = [];
  private _nextThrowIndex = 0;
  private _barrageCountTriggered = 0;

  constructor(config: Partial<BossConfig> = {}, rng: () => number = Math.random) {
    this.config = { ...DEFAULT_BOSS_CONFIG, ...config };
    this.rng = rng;
    this._nextTriggerAtSec = this.config.firstTriggerAtSec;
  }

  get state(): BossState {
    return this._state;
  }

  get isActive(): boolean {
    return this._state === 'telegraph' || this._state === 'barrage';
  }

  get nextTriggerAtSec(): number {
    return this._nextTriggerAtSec;
  }

  get throwsRemaining(): number {
    if (this._state !== 'barrage') {
      return 0;
    }
    return Math.max(0, this._plan.length - this._nextThrowIndex);
  }

  get barrageCountTriggered(): number {
    return this._barrageCountTriggered;
  }

  update(dtMs: number, elapsedSec: number): BossTickResult {
    const safeDt = Math.max(0, dtMs);
    const previousState = this._state;
    const throwsToSpawn: BossThrowPlan[] = [];

    if (this._state === 'idle') {
      if (elapsedSec >= this._nextTriggerAtSec) {
        this._state = 'telegraph';
        this._stateTimerMs = 0;
        this._plan = this.buildBarragePlan();
        this._nextThrowIndex = 0;
        this._barrageCountTriggered += 1;
      }
    } else if (this._state === 'telegraph') {
      this._stateTimerMs += safeDt;
      if (this._stateTimerMs >= this.config.telegraphDurationMs) {
        const overflow = this._stateTimerMs - this.config.telegraphDurationMs;
        this._state = 'barrage';
        this._stateTimerMs = overflow;
        this.emitDueThrows(throwsToSpawn, elapsedSec);
      }
    } else if (this._state === 'barrage') {
      this._stateTimerMs += safeDt;
      this.emitDueThrows(throwsToSpawn, elapsedSec);
    } else if (this._state === 'cooldown') {
      this._stateTimerMs += safeDt;
      if (this._stateTimerMs >= this.config.cooldownDurationMs) {
        this._state = 'idle';
        this._stateTimerMs = 0;
        this._nextTriggerAtSec = elapsedSec + this.config.intervalSec;
      }
    }

    return {
      state: this._state,
      previousState,
      stateChanged: this._state !== previousState,
      throwsToSpawn,
    };
  }

  reset(): void {
    this._state = 'idle';
    this._stateTimerMs = 0;
    this._nextTriggerAtSec = this.config.firstTriggerAtSec;
    this._plan = [];
    this._nextThrowIndex = 0;
    this._barrageCountTriggered = 0;
  }

  private emitDueThrows(out: BossThrowPlan[], elapsedSec: number): void {
    while (this._nextThrowIndex < this._plan.length) {
      const scheduledAt = this._nextThrowIndex * this.config.barrageSpacingMs;
      if (this._stateTimerMs >= scheduledAt) {
        out.push(this._plan[this._nextThrowIndex]);
        this._nextThrowIndex += 1;
      } else {
        break;
      }
    }

    if (this._nextThrowIndex >= this._plan.length) {
      if (this.config.cooldownDurationMs > 0) {
        this._state = 'cooldown';
        this._stateTimerMs = 0;
      } else {
        this._state = 'idle';
        this._stateTimerMs = 0;
        this._nextTriggerAtSec = elapsedSec + this.config.intervalSec;
      }
    }
  }

  private buildBarragePlan(): BossThrowPlan[] {
    const count = Math.max(1, this.config.barrageCount);

    // Guaranteed fair mix: 1-2 bombs (never all bombs), 3-4 foods (with 1 optional Teh Tarik)
    const maxBombs = Math.min(2, Math.max(1, count - 3));
    const bombCount = count >= 5 ? (this.rng() < 0.55 ? 2 : 1) : Math.min(1, maxBombs);

    const slots: Array<'food' | 'bomb' | 'teh-tarik'> = [];
    for (let i = 0; i < bombCount; i++) {
      slots.push('bomb');
    }
    if (count - bombCount >= 3 && this.rng() < 0.65) {
      slots.push('teh-tarik');
    }
    while (slots.length < count) {
      slots.push('food');
    }
    this.shuffle(slots);

    // Evenly spread horizontal lanes so the 5-object wave is chaotic yet fair
    const lanes: number[] = [];
    const span = PLAYFIELD_MAX_TARGET_X - PLAYFIELD_MIN_TARGET_X;
    for (let i = 0; i < count; i++) {
      const base =
        count === 1
          ? (PLAYFIELD_MIN_TARGET_X + PLAYFIELD_MAX_TARGET_X) / 2
          : PLAYFIELD_MIN_TARGET_X + (span * i) / (count - 1);
      const jitter = (this.rng() - 0.5) * 26;
      const clamped = Math.round(
        Math.max(PLAYFIELD_MIN_TARGET_X, Math.min(PLAYFIELD_MAX_TARGET_X, base + jitter)),
      );
      lanes.push(clamped);
    }
    this.shuffle(lanes);

    return slots.map((slot, index) => ({
      index,
      isBomb: slot === 'bomb',
      isTehTarik: slot === 'teh-tarik',
      targetX: lanes[index],
    }));
  }

  private shuffle<T>(arr: T[]): void {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }
}
