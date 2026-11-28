import type { FoodDefinition } from '../types/game';

export const TEH_TARIK_DEF: FoodDefinition = {
  key: 'teh-tarik',
  label: 'Teh Tarik',
  points: 150,
  kind: 'bonus',
  bonusCombo: 3,
  gravityScale: 0,
};

export interface TehTarikMotionConfig {
  originX: number;
  amplitude: number;
  frequency: number;
  phase: number;
  fallSpeed: number;
}

export const TEH_TARIK_MIN_X = 44;
export const TEH_TARIK_MAX_X = 436;

/**
 * Pure deterministic sinusoidal X calculation for Teh Tarik's sweeping S-curve descent.
 */
export function computeCurvedX(
  originX: number,
  elapsedSec: number,
  amplitude: number,
  frequency: number,
  phase: number,
  minX = TEH_TARIK_MIN_X,
  maxX = TEH_TARIK_MAX_X,
): number {
  const safeElapsed = Math.max(0, elapsedSec);
  const rawX = originX + Math.sin(safeElapsed * frequency * Math.PI * 2 + phase) * amplitude;
  return Math.max(minX, Math.min(maxX, rawX));
}

/**
 * Returns delay in milliseconds until the next Teh Tarik bonus spawns.
 * First spawn is ~10s; subsequent spawns occur every 12-16s.
 */
export function getNextTehTarikDelayMs(
  isFirst: boolean,
  rng: () => number = Math.random,
): number {
  if (isFirst) {
    return 10000;
  }
  const r = Math.max(0, Math.min(1, rng()));
  return Math.round(12000 + r * 4000);
}

/**
 * Generates curved descent parameters for a newly spawned Teh Tarik bonus.
 */
export function createTehTarikMotionConfig(
  originX: number,
  rng: () => number = Math.random,
): TehTarikMotionConfig {
  const clampedOrigin = Math.max(100, Math.min(380, originX));
  const amplitude = 56 + rng() * 26;
  const frequency = 0.65 + rng() * 0.25;
  const phase = rng() < 0.5 ? 0 : Math.PI;
  const fallSpeed = 62 + rng() * 14;

  return {
    originX: clampedOrigin,
    amplitude,
    frequency,
    phase,
    fallSpeed,
  };
}
