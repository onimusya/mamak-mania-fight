import { describe, expect, it } from 'vitest';
import {
  VIP_BONUS_COMBO,
  VIP_FIRST_ORDER_MS,
  VIP_ORDER_DURATION_MS,
  VIP_ORDER_INTERVAL_MS,
  VIP_TIP_POINTS,
  VipOrderSystem,
} from '../src/systems/VipOrderSystem';
import { getFoodsForMode } from '../src/types/game';

function createSequenceRng(values: number[]): () => number {
  let idx = 0;
  return () => {
    const val = values[idx % values.length];
    idx += 1;
    return val;
  };
}

describe('VipOrderSystem', () => {
  it('starts the first VIP order at 12s with mode-appropriate dishes', () => {
    const sys = new VipOrderSystem(createSequenceRng([0.1, 0.0, 0.2]));

    // Before 12s -> no order
    const early = sys.update(500, VIP_FIRST_ORDER_MS - 100, 'mamak');
    expect(early.started).toBeNull();
    expect(sys.getActiveOrder()).toBeNull();

    // At 12s -> starts a Mamak order
    const started = sys.update(100, VIP_FIRST_ORDER_MS, 'mamak');
    expect(started.started).not.toBeNull();
    expect(started.expired).toBe(false);

    const order = sys.getActiveOrder()!;
    expect(order.mode).toBe('mamak');
    expect(order.remainingMs).toBe(VIP_ORDER_DURATION_MS);

    const mamakKeys = new Set(getFoodsForMode('mamak').map((f) => f.key));
    let totalRequired = 0;
    for (const item of order.items) {
      expect(mamakKeys.has(item.dishKey)).toBe(true);
      expect(item.caught).toBe(0);
      totalRequired += item.required;
    }
    expect(totalRequired).toBeGreaterThanOrEqual(2);
    expect(totalRequired).toBeLessThanOrEqual(3);
  });

  it('generates Pasar Malam dishes in pasar-malam mode and supports 2-dish orders', () => {
    // 0.8 >= 0.5 selects 2-dish order; 0.0 picks index 0; 0.0 offset=1 picks index 1; 0.8 -> firstRequired=1
    const sys = new VipOrderSystem(createSequenceRng([0.8, 0.0, 0.0, 0.8]));
    sys.update(100, VIP_FIRST_ORDER_MS, 'pasar-malam');

    const order = sys.getActiveOrder()!;
    expect(order).not.toBeNull();
    expect(order.items).toHaveLength(2);
    expect(order.items[0].dishKey).not.toBe(order.items[1].dishKey);

    const pasarKeys = new Set(getFoodsForMode('pasar-malam').map((f) => f.key));
    for (const item of order.items) {
      expect(pasarKeys.has(item.dishKey)).toBe(true);
    }
  });

  it('tracks catches, ignores unrelated dishes, and awards tip + combo on completion', () => {
    // Single-dish order: rng 0.1 (<0.5 single), 0.0 (roti-canai), 0.2 (<0.5 -> required 2)
    const sys = new VipOrderSystem(createSequenceRng([0.1, 0.0, 0.2]));
    sys.update(100, VIP_FIRST_ORDER_MS, 'mamak');

    const order = sys.getActiveOrder()!;
    expect(order.items).toHaveLength(1);
    expect(order.items[0].dishKey).toBe('roti-canai');
    expect(order.items[0].required).toBe(2);

    // Unrelated dish does not match
    const miss = sys.onCatchFood('satay');
    expect(miss).toEqual({ matched: false, completed: false, tipPoints: 0, bonusCombo: 0 });

    // First matching catch
    const first = sys.onCatchFood('roti-canai');
    expect(first).toEqual({ matched: true, completed: false, tipPoints: 0, bonusCombo: 0 });
    expect(sys.getActiveOrder()?.items[0].caught).toBe(1);

    // Second matching catch completes order
    const done = sys.onCatchFood('roti-canai');
    expect(done).toEqual({
      matched: true,
      completed: true,
      tipPoints: VIP_TIP_POINTS,
      bonusCombo: VIP_BONUS_COMBO,
    });
    expect(sys.getActiveOrder()).toBeNull();

    // Next order waits for VIP_ORDER_INTERVAL_MS
    const beforeNext = sys.update(100, VIP_FIRST_ORDER_MS + VIP_ORDER_INTERVAL_MS - 100, 'mamak');
    expect(beforeNext.started).toBeNull();

    const next = sys.update(100, VIP_FIRST_ORDER_MS + VIP_ORDER_INTERVAL_MS, 'mamak');
    expect(next.started).not.toBeNull();
  });

  it('expires an uncompleted order after 16s and resets cleanly', () => {
    const sys = new VipOrderSystem(createSequenceRng([0.1, 0.0, 0.2]));
    sys.update(100, VIP_FIRST_ORDER_MS, 'mamak');
    expect(sys.getActiveOrder()).not.toBeNull();

    const mid = sys.update(8000, VIP_FIRST_ORDER_MS + 8000, 'mamak');
    expect(mid.expired).toBe(false);
    expect(mid.activeOrder?.remainingMs).toBe(VIP_ORDER_DURATION_MS - 8000);

    const end = sys.update(8000, VIP_FIRST_ORDER_MS + 16000, 'mamak');
    expect(end.expired).toBe(true);
    expect(sys.getActiveOrder()).toBeNull();

    sys.reset();
    expect(sys.getActiveOrder()).toBeNull();
    const afterReset = sys.update(100, VIP_FIRST_ORDER_MS, 'mamak');
    expect(afterReset.started?.id).toBe(1);
  });
});
