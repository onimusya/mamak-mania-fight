import { describe, expect, it } from 'vitest';
import {
  BROOM_CLEAN_AMOUNT,
  DIRT_PER_MISS,
  DirtSystem,
  MAX_DIRT,
  MOP_CLEAN_AMOUNT,
} from '../src/systems/DirtSystem';

describe('DirtSystem', () => {
  it('starts clean at 0 dirt with ratio 0 and not danger/full', () => {
    const system = new DirtSystem();
    expect(system.dirt).toBe(0);
    expect(system.ratio).toBe(0);
    expect(system.isDanger).toBe(false);
    expect(system.isFull).toBe(false);
  });

  it('accumulates miss dirt and triggers isFull at 100', () => {
    const system = new DirtSystem();
    expect(DIRT_PER_MISS).toBe(12);

    // 8 misses -> 96 (danger, not yet full)
    for (let i = 0; i < 8; i++) {
      const res = system.addMissDirt();
      expect(res.isFull).toBe(false);
    }
    expect(system.dirt).toBe(96);
    expect(system.isDanger).toBe(true);
    expect(system.isFull).toBe(false);

    // 9th miss -> clamped to 100 and triggers isFull
    const finalRes = system.addMissDirt();
    expect(finalRes.dirt).toBe(MAX_DIRT);
    expect(finalRes.ratio).toBe(1);
    expect(finalRes.isFull).toBe(true);
    expect(system.isFull).toBe(true);
  });

  it('enters danger state at dirt >= 70', () => {
    const system = new DirtSystem();
    system.addMissDirt(69);
    expect(system.isDanger).toBe(false);
    system.addMissDirt(1);
    expect(system.dirt).toBe(70);
    expect(system.isDanger).toBe(true);
  });

  it('cleans dirt with broom/mop amounts and clamps cleanly at 0', () => {
    const system = new DirtSystem();
    system.addMissDirt(60);

    const mopRes = system.cleanDirt(MOP_CLEAN_AMOUNT);
    expect(mopRes.cleaned).toBe(45);
    expect(mopRes.dirt).toBe(15);
    expect(mopRes.ratio).toBeCloseTo(0.15, 5);

    const broomRes = system.cleanDirt(BROOM_CLEAN_AMOUNT);
    expect(broomRes.cleaned).toBe(15);
    expect(broomRes.dirt).toBe(0);
    expect(broomRes.ratio).toBe(0);
    expect(system.dirt).toBe(0);
  });

  it('resets dirt to 0 on level up', () => {
    const system = new DirtSystem();
    system.addMissDirt(84);
    expect(system.isDanger).toBe(true);

    system.reset();
    expect(system.dirt).toBe(0);
    expect(system.ratio).toBe(0);
    expect(system.isDanger).toBe(false);
    expect(system.isFull).toBe(false);
  });

  it('scales cleaner spawn probability with dirt and never spawns at 0 dirt', () => {
    const system = new DirtSystem();
    expect(system.shouldSpawnCleaner(0)).toBe(false);

    // Low dirt (1..29): 0.12
    system.addMissDirt(12);
    expect(system.shouldSpawnCleaner(0.11)).toBe(true);
    expect(system.shouldSpawnCleaner(0.12)).toBe(false);

    // Mid dirt (30..64): 0.22
    system.addMissDirt(24); // 36
    expect(system.shouldSpawnCleaner(0.21)).toBe(true);
    expect(system.shouldSpawnCleaner(0.22)).toBe(false);

    // High dirt (>= 65): 0.35
    system.addMissDirt(36); // 72
    expect(system.shouldSpawnCleaner(0.34)).toBe(true);
    expect(system.shouldSpawnCleaner(0.35)).toBe(false);
  });
});
