import { describe, expect, it } from 'vitest';
import {
  getBombChance,
  getDifficultyProgress,
  getGravityY,
  getHorizontalSpread,
  getLaunchSpeed,
  getThrowIntervalMs,
} from '../src/systems/DifficultySystem';

describe('DifficultySystem', () => {
  it('clamps elapsedSeconds gracefully for negative and very large values', () => {
    expect(getDifficultyProgress(-10)).toBe(0);
    expect(getDifficultyProgress(0)).toBe(0);
    expect(getDifficultyProgress(120)).toBe(1);
    expect(getDifficultyProgress(999)).toBe(1);
  });

  it('ramps throw interval down from ~1150ms to ~480ms in mamak mode', () => {
    const start = getThrowIntervalMs(0, 'mamak');
    const mid = getThrowIntervalMs(60, 'mamak');
    const end = getThrowIntervalMs(120, 'mamak');

    expect(start).toBe(1150);
    expect(end).toBe(480);
    expect(mid).toBeLessThan(start);
    expect(mid).toBeGreaterThan(end);
  });

  it('ramps gravity and launch speed smoothly upward over time', () => {
    expect(getGravityY(60, 'mamak')).toBeGreaterThan(getGravityY(0, 'mamak'));
    expect(getGravityY(120, 'mamak')).toBeGreaterThan(getGravityY(60, 'mamak'));

    expect(getLaunchSpeed(60, 'mamak')).toBeGreaterThan(getLaunchSpeed(0, 'mamak'));
    expect(getLaunchSpeed(120, 'mamak')).toBeGreaterThan(getLaunchSpeed(60, 'mamak'));
  });

  it('ramps bomb chance from 0.14 up to 0.34 in mamak mode', () => {
    expect(getBombChance(0, 'mamak')).toBeCloseTo(0.14, 4);
    expect(getBombChance(120, 'mamak')).toBeCloseTo(0.34, 4);
    expect(getBombChance(60, 'mamak')).toBeGreaterThan(0.14);
    expect(getBombChance(60, 'mamak')).toBeLessThan(0.34);
  });

  it('ramps horizontal spread from 90 up to 190 in mamak mode', () => {
    expect(getHorizontalSpread(0, 'mamak')).toBe(90);
    expect(getHorizontalSpread(120, 'mamak')).toBe(190);
    expect(getHorizontalSpread(60, 'mamak')).toBeGreaterThan(90);
    expect(getHorizontalSpread(60, 'mamak')).toBeLessThan(190);
  });

  it('makes pasar-malam mode slightly spicier than mamak mode', () => {
    expect(getThrowIntervalMs(30, 'pasar-malam')).toBeLessThan(getThrowIntervalMs(30, 'mamak'));
    expect(getGravityY(30, 'pasar-malam')).toBeGreaterThan(getGravityY(30, 'mamak'));
    expect(getBombChance(30, 'pasar-malam')).toBeGreaterThan(getBombChance(30, 'mamak'));
    expect(getHorizontalSpread(30, 'pasar-malam')).toBeGreaterThan(
      getHorizontalSpread(30, 'mamak'),
    );
  });
});
