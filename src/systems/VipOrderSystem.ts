import { type GameMode, getFoodsForMode } from '../types/game';

export const VIP_FIRST_ORDER_MS = 12_000;
export const VIP_ORDER_INTERVAL_MS = 20_000;
export const VIP_ORDER_DURATION_MS = 16_000;
export const VIP_TIP_POINTS = 300;
export const VIP_BONUS_COMBO = 3;

export interface VipOrderRequirement {
  dishKey: string;
  label: string;
  required: number;
  caught: number;
}

export interface VipOrder {
  id: number;
  mode: GameMode;
  items: VipOrderRequirement[];
  remainingMs: number;
  durationMs: number;
}

export interface VipOrderTickResult {
  started: VipOrder | null;
  expired: boolean;
  activeOrder: VipOrder | null;
}

export interface VipCatchResult {
  matched: boolean;
  completed: boolean;
  tipPoints: number;
  bonusCombo: number;
}

/**
 * Pure deterministic VIP Order Rush state machine.
 * Periodically creates a 16s kopitiam order slip requesting 2-3 mode-appropriate dishes.
 */
export class VipOrderSystem {
  private activeOrder: VipOrder | null = null;
  private nextOrderAtMs = VIP_FIRST_ORDER_MS;
  private nextOrderId = 1;
  private lastElapsedMs = 0;

  constructor(private readonly rng: () => number = Math.random) {}

  update(deltaMs: number, elapsedMs: number, mode: GameMode): VipOrderTickResult {
    const safeDelta = Math.max(0, deltaMs);
    this.lastElapsedMs = Math.max(0, elapsedMs);

    if (this.activeOrder) {
      this.activeOrder.remainingMs = Math.max(0, this.activeOrder.remainingMs - safeDelta);
      if (this.activeOrder.remainingMs <= 0) {
        this.activeOrder = null;
        this.nextOrderAtMs = this.lastElapsedMs + VIP_ORDER_INTERVAL_MS;
        return { started: null, expired: true, activeOrder: null };
      }
      return { started: null, expired: false, activeOrder: this.activeOrder };
    }

    if (this.lastElapsedMs >= this.nextOrderAtMs) {
      this.activeOrder = this.createOrder(mode);
      return { started: this.activeOrder, expired: false, activeOrder: this.activeOrder };
    }

    return { started: null, expired: false, activeOrder: null };
  }

  onCatchFood(dishKey: string): VipCatchResult {
    if (!this.activeOrder) {
      return { matched: false, completed: false, tipPoints: 0, bonusCombo: 0 };
    }

    const req = this.activeOrder.items.find(
      (item) => item.dishKey === dishKey && item.caught < item.required,
    );
    if (!req) {
      return { matched: false, completed: false, tipPoints: 0, bonusCombo: 0 };
    }

    req.caught += 1;
    const completed = this.activeOrder.items.every((item) => item.caught >= item.required);
    if (completed) {
      this.activeOrder = null;
      this.nextOrderAtMs = this.lastElapsedMs + VIP_ORDER_INTERVAL_MS;
      return {
        matched: true,
        completed: true,
        tipPoints: VIP_TIP_POINTS,
        bonusCombo: VIP_BONUS_COMBO,
      };
    }

    return { matched: true, completed: false, tipPoints: 0, bonusCombo: 0 };
  }

  getActiveOrder(): VipOrder | null {
    return this.activeOrder;
  }

  reset(): void {
    this.activeOrder = null;
    this.nextOrderAtMs = VIP_FIRST_ORDER_MS;
    this.nextOrderId = 1;
    this.lastElapsedMs = 0;
  }

  private createOrder(mode: GameMode): VipOrder {
    const foods = getFoodsForMode(mode);
    const id = this.nextOrderId++;

    const pickIndex = (len: number): number => {
      const v = this.rng();
      const clamped = Number.isFinite(v) ? Math.min(0.999999, Math.max(0, v)) : 0;
      return Math.floor(clamped * len);
    };

    const singleDish = this.rng() < 0.5 || foods.length < 2;
    const items: VipOrderRequirement[] = [];

    if (singleDish) {
      const dish = foods[pickIndex(foods.length)];
      const required = this.rng() < 0.5 ? 2 : 3;
      items.push({
        dishKey: dish.key,
        label: dish.label,
        required,
        caught: 0,
      });
    } else {
      const firstIdx = pickIndex(foods.length);
      const offset = 1 + pickIndex(foods.length - 1);
      const secondIdx = (firstIdx + offset) % foods.length;
      const firstDish = foods[firstIdx];
      const secondDish = foods[secondIdx];
      const firstRequired = this.rng() < 0.4 ? 2 : 1;
      items.push(
        {
          dishKey: firstDish.key,
          label: firstDish.label,
          required: firstRequired,
          caught: 0,
        },
        {
          dishKey: secondDish.key,
          label: secondDish.label,
          required: 1,
          caught: 0,
        },
      );
    }

    return {
      id,
      mode,
      items,
      remainingMs: VIP_ORDER_DURATION_MS,
      durationMs: VIP_ORDER_DURATION_MS,
    };
  }
}
