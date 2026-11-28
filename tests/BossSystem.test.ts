import { describe, expect, it } from 'vitest';
import { BossSystem, type BossThrowPlan } from '../src/systems/BossSystem';

function makeSeededRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('BossSystem', () => {
  it('stays idle until firstTriggerAtSec, then enters telegraph', () => {
    const boss = new BossSystem(
      { firstTriggerAtSec: 18, intervalSec: 24, telegraphDurationMs: 1500, barrageSpacingMs: 260 },
      makeSeededRng(1),
    );

    expect(boss.state).toBe('idle');
    expect(boss.isActive).toBe(false);

    const before = boss.update(500, 17.5);
    expect(before.state).toBe('idle');
    expect(before.stateChanged).toBe(false);
    expect(before.throwsToSpawn).toHaveLength(0);

    const trigger = boss.update(500, 18.0);
    expect(trigger.state).toBe('telegraph');
    expect(trigger.stateChanged).toBe(true);
    expect(boss.isActive).toBe(true);
    expect(boss.barrageCountTriggered).toBe(1);
  });

  it('transitions telegraph -> barrage of exactly 5 items with fair food/bomb mix -> cooldown -> idle', () => {
    const boss = new BossSystem(
      {
        firstTriggerAtSec: 18,
        intervalSec: 24,
        telegraphDurationMs: 1500,
        barrageCount: 5,
        barrageSpacingMs: 260,
        cooldownDurationMs: 500,
      },
      makeSeededRng(7),
    );

    let elapsedSec = 18;
    // Trigger telegraph
    boss.update(100, elapsedSec);
    expect(boss.state).toBe('telegraph');

    // Advance 1400ms (still telegraphing, 0 throws)
    for (let i = 0; i < 14; i++) {
      elapsedSec += 0.1;
      const tick = boss.update(100, elapsedSec);
      expect(tick.state).toBe('telegraph');
      expect(tick.throwsToSpawn).toHaveLength(0);
    }

    // Advance across telegraph finish & barrage
    const emitted: BossThrowPlan[] = [];
    for (let i = 0; i < 20; i++) {
      elapsedSec += 0.1;
      const tick = boss.update(100, elapsedSec);
      emitted.push(...tick.throwsToSpawn);
    }

    expect(emitted).toHaveLength(5);

    const bombs = emitted.filter((t) => t.isBomb);
    const nonBombs = emitted.filter((t) => !t.isBomb);
    expect(bombs.length).toBeGreaterThanOrEqual(1);
    expect(bombs.length).toBeLessThanOrEqual(2);
    expect(nonBombs.length).toBeGreaterThanOrEqual(3);
    expect(nonBombs.length).toBeLessThanOrEqual(4);

    // All target lanes should stay safely inside playfield bounds and span widely
    const xs = emitted.map((t) => t.targetX);
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(64);
      expect(x).toBeLessThanOrEqual(416);
    }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(200);

    // Should have returned to idle after cooldown and scheduled next trigger ~24s later
    expect(boss.state).toBe('idle');
    expect(boss.isActive).toBe(false);
    expect(boss.nextTriggerAtSec).toBeGreaterThan(elapsedSec + 20);
  });

  it('never spawns 5 bombs across many seeded waves', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const boss = new BossSystem({ firstTriggerAtSec: 1, cooldownDurationMs: 0 }, makeSeededRng(seed));
      boss.update(16, 1);
      const emitted: BossThrowPlan[] = [];
      for (let step = 0; step < 30; step++) {
        emitted.push(...boss.update(100, 1 + step * 0.1).throwsToSpawn);
      }
      expect(emitted).toHaveLength(5);
      const bombCount = emitted.filter((t) => t.isBomb).length;
      expect(bombCount).toBeGreaterThanOrEqual(1);
      expect(bombCount).toBeLessThanOrEqual(2);
    }
  });

  it('reset restores initial idle state and trigger timing', () => {
    const boss = new BossSystem({ firstTriggerAtSec: 18 }, makeSeededRng(3));
    boss.update(100, 18);
    expect(boss.state).toBe('telegraph');

    boss.reset();
    expect(boss.state).toBe('idle');
    expect(boss.isActive).toBe(false);
    expect(boss.nextTriggerAtSec).toBe(18);
    expect(boss.barrageCountTriggered).toBe(0);
  });
});
