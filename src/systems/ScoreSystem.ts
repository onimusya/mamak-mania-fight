export interface CatchResult {
  pointsAdded: number;
  multiplier: number;
  combo: number;
  score: number;
}

export interface BombHitResult {
  lives: number;
  isGameOver: boolean;
}

export interface HealLifeResult {
  lives: number;
  healed: boolean;
}

export function getMultiplierForCombo(combo: number): number {
  if (combo >= 20) {
    return 5;
  }
  if (combo >= 10) {
    return 3;
  }
  if (combo >= 5) {
    return 2;
  }
  return 1;
}

export class ScoreSystem {
  private _score = 0;
  private _combo = 0;
  private _maxCombo = 0;
  private _lives: number;
  private readonly initialLives: number;

  constructor(initialLives = 3) {
    this.initialLives = Math.max(1, Math.floor(initialLives));
    this._lives = this.initialLives;
  }

  get score(): number {
    return this._score;
  }

  get combo(): number {
    return this._combo;
  }

  get maxCombo(): number {
    return this._maxCombo;
  }

  get lives(): number {
    return this._lives;
  }

  get maxLives(): number {
    return this.initialLives;
  }

  get multiplier(): number {
    return getMultiplierForCombo(this._combo);
  }

  get isGameOver(): boolean {
    return this._lives <= 0;
  }

  catchFood(basePoints: number, bonusCombo = 0, feverFactor = 1): CatchResult {
    const safePoints = Math.max(0, Math.floor(basePoints));
    const safeBonus = Math.max(0, Math.floor(bonusCombo));
    const safeFever = Number.isFinite(feverFactor) && feverFactor > 0 ? feverFactor : 1;

    this._combo += 1 + safeBonus;
    if (this._combo > this._maxCombo) {
      this._maxCombo = this._combo;
    }

    const multiplier = getMultiplierForCombo(this._combo);
    const pointsAdded = Math.round(safePoints * multiplier * safeFever);
    this._score += pointsAdded;

    return {
      pointsAdded,
      multiplier,
      combo: this._combo,
      score: this._score,
    };
  }

  /**
   * Awards flat bonus points and an exact combo boost (e.g., VIP Order Tip or Petting Oyen).
   */
  addBonus(points: number, bonusCombo = 0): CatchResult {
    const safePoints = Math.max(0, Math.floor(points));
    const safeBonus = Math.max(0, Math.floor(bonusCombo));

    this._combo += safeBonus;
    if (this._combo > this._maxCombo) {
      this._maxCombo = this._combo;
    }

    const multiplier = getMultiplierForCombo(this._combo);
    this._score += safePoints;

    return {
      pointsAdded: safePoints,
      multiplier,
      combo: this._combo,
      score: this._score,
    };
  }

  /**
   * Restores +1 life up to maxLives (default 3).
   */
  healLife(): HealLifeResult {
    if (this._lives >= this.initialLives) {
      return { lives: this._lives, healed: false };
    }
    this._lives = Math.min(this.initialLives, this._lives + 1);
    return { lives: this._lives, healed: true };
  }

  /**
   * Missing normal food resets combo ONLY — it never costs a life.
   */
  missFood(): void {
    this._combo = 0;
  }

  hitBomb(): BombHitResult {
    this._lives = Math.max(0, this._lives - 1);
    this._combo = 0;
    return {
      lives: this._lives,
      isGameOver: this._lives === 0,
    };
  }

  reset(): void {
    this._score = 0;
    this._combo = 0;
    this._maxCombo = 0;
    this._lives = this.initialLives;
  }
}
