export const MAX_DIRT = 100;
export const DIRT_PER_MISS = 12;
export const BROOM_CLEAN_AMOUNT = 30;
export const MOP_CLEAN_AMOUNT = 45;

export interface AddMissDirtResult {
  dirt: number;
  ratio: number;
  isFull: boolean;
}

export interface CleanDirtResult {
  dirt: number;
  ratio: number;
  cleaned: number;
}

export class DirtSystem {
  private _dirt = 0;

  get dirt(): number {
    return this._dirt;
  }

  get ratio(): number {
    return this._dirt / MAX_DIRT;
  }

  get isFull(): boolean {
    return this._dirt >= MAX_DIRT;
  }

  get isDanger(): boolean {
    return this._dirt >= 70;
  }

  addMissDirt(amount: number = DIRT_PER_MISS): AddMissDirtResult {
    const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
    this._dirt = Math.min(MAX_DIRT, this._dirt + safeAmount);
    return {
      dirt: this._dirt,
      ratio: this.ratio,
      isFull: this.isFull,
    };
  }

  cleanDirt(amount: number): CleanDirtResult {
    const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
    const prev = this._dirt;
    this._dirt = Math.max(0, this._dirt - safeAmount);
    return {
      dirt: this._dirt,
      ratio: this.ratio,
      cleaned: prev - this._dirt,
    };
  }

  reset(): void {
    this._dirt = 0;
  }

  shouldSpawnCleaner(randomValue: number): boolean {
    if (this._dirt <= 0) {
      return false;
    }
    const chance = this._dirt >= 65 ? 0.35 : this._dirt >= 30 ? 0.22 : 0.12;
    return randomValue < chance;
  }
}
