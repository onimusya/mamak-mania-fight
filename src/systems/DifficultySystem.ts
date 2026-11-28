import type { GameMode } from '../types/game';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

/**
 * Computes normalized difficulty progression in [0, 1] over a 120-second ramp
 * with a gentle ease-out curve so early seconds feel welcoming and late runs stay fair.
 */
export function getDifficultyProgress(elapsedSeconds: number): number {
  const safeSeconds = Math.max(0, elapsedSeconds);
  const linear = clamp(safeSeconds / 120, 0, 1);
  return 1 - Math.pow(1 - linear, 1.35);
}

/**
 * Interval between chef tosses in milliseconds.
 * Mamak Stall: 1150ms -> 480ms.
 * Pasar Malam: 1020ms -> 430ms.
 */
export function getThrowIntervalMs(elapsedSeconds: number, mode: GameMode = 'mamak'): number {
  const t = getDifficultyProgress(elapsedSeconds);
  const start = mode === 'pasar-malam' ? 1020 : 1150;
  const end = mode === 'pasar-malam' ? 430 : 480;
  return Math.round(lerp(start, end, t));
}

/**
 * Downward gravity in px/s^2 for tossed items.
 * Mamak Stall: 215 -> 365.
 * Pasar Malam: 240 -> 395.
 */
export function getGravityY(elapsedSeconds: number, mode: GameMode = 'mamak'): number {
  const t = getDifficultyProgress(elapsedSeconds);
  const start = mode === 'pasar-malam' ? 240 : 215;
  const end = mode === 'pasar-malam' ? 395 : 365;
  return Math.round(lerp(start, end, t));
}

/**
 * Initial upward launch speed in px/s for parabolic arcs.
 * Mamak Stall: 95 -> 155.
 * Pasar Malam: 105 -> 168.
 */
export function getLaunchSpeed(elapsedSeconds: number, mode: GameMode = 'mamak'): number {
  const t = getDifficultyProgress(elapsedSeconds);
  const start = mode === 'pasar-malam' ? 105 : 95;
  const end = mode === 'pasar-malam' ? 168 : 155;
  return Math.round(lerp(start, end, t));
}

/**
 * Probability [0..1] that a tossed item is a bomb/mercun hazard.
 * Mamak Stall: 0.14 -> 0.34.
 * Pasar Malam: 0.18 -> 0.38.
 */
export function getBombChance(elapsedSeconds: number, mode: GameMode = 'mamak'): number {
  const t = getDifficultyProgress(elapsedSeconds);
  const start = mode === 'pasar-malam' ? 0.18 : 0.14;
  const end = mode === 'pasar-malam' ? 0.38 : 0.34;
  return Number(lerp(start, end, t).toFixed(4));
}

/**
 * Horizontal target spread in px from the chef's X position.
 * Mamak Stall: 90 -> 190.
 * Pasar Malam: 105 -> 205.
 */
export function getHorizontalSpread(elapsedSeconds: number, mode: GameMode = 'mamak'): number {
  const t = getDifficultyProgress(elapsedSeconds);
  const start = mode === 'pasar-malam' ? 105 : 90;
  const end = mode === 'pasar-malam' ? 205 : 190;
  return Math.round(lerp(start, end, t));
}
