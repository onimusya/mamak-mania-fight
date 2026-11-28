import { describe, expect, it } from 'vitest';
import {
  computeCurvedX,
  createTehTarikMotionConfig,
  getNextTehTarikDelayMs,
  TEH_TARIK_DEF,
  TEH_TARIK_MAX_X,
  TEH_TARIK_MIN_X,
} from '../src/systems/TehTarikSystem';

describe('TehTarikSystem', () => {
  it('defines TEH_TARIK_DEF with 150 base points and +3 bonus combo', () => {
    expect(TEH_TARIK_DEF.key).toBe('teh-tarik');
    expect(TEH_TARIK_DEF.kind).toBe('bonus');
    expect(TEH_TARIK_DEF.points).toBe(150);
    expect(TEH_TARIK_DEF.bonusCombo).toBe(3);
  });

  it('oscillates visibly along a sinusoidal S-curve', () => {
    const originX = 240;
    const amplitude = 70;
    const frequency = 1; // 1 full cycle per second
    const phase = 0;

    const x0 = computeCurvedX(originX, 0, amplitude, frequency, phase);
    const xQuarter = computeCurvedX(originX, 0.25, amplitude, frequency, phase);
    const xHalf = computeCurvedX(originX, 0.5, amplitude, frequency, phase);
    const xThreeQuarter = computeCurvedX(originX, 0.75, amplitude, frequency, phase);

    expect(x0).toBeCloseTo(240, 3);
    expect(xQuarter).toBeCloseTo(310, 3);
    expect(xHalf).toBeCloseTo(240, 3);
    expect(xThreeQuarter).toBeCloseTo(170, 3);
    expect(xQuarter - xThreeQuarter).toBeCloseTo(140, 3);
  });

  it('clamps curved X strictly within [minX, maxX] even near screen edges', () => {
    const leftClamped = computeCurvedX(50, 0.75, 100, 1, 0, TEH_TARIK_MIN_X, TEH_TARIK_MAX_X);
    const rightClamped = computeCurvedX(430, 0.25, 100, 1, 0, TEH_TARIK_MIN_X, TEH_TARIK_MAX_X);

    expect(leftClamped).toBe(TEH_TARIK_MIN_X);
    expect(rightClamped).toBe(TEH_TARIK_MAX_X);
  });

  it('schedules first Teh Tarik around 10s and subsequent spawns in 12s-16s range', () => {
    expect(getNextTehTarikDelayMs(true)).toBe(10000);
    expect(getNextTehTarikDelayMs(false, () => 0)).toBe(12000);
    expect(getNextTehTarikDelayMs(false, () => 0.5)).toBe(14000);
    expect(getNextTehTarikDelayMs(false, () => 1)).toBe(16000);
  });

  it('creates valid motion configs with clamped origin and positive fall speed', () => {
    const cfg = createTehTarikMotionConfig(10, () => 0.5);
    expect(cfg.originX).toBe(100);
    expect(cfg.amplitude).toBeGreaterThanOrEqual(56);
    expect(cfg.frequency).toBeGreaterThan(0.5);
    expect(cfg.fallSpeed).toBeGreaterThan(50);
  });
});
