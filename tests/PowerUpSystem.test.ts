import { describe, expect, it } from 'vitest';
import {
  BIG_PLATE_DURATION_MS,
  BIG_PLATE_WIDTH_BONUS,
  canSpawnBigPlate,
  canSpawnKopiO,
  canSpawnMiloDino,
  canSpawnSlowTime,
  FEVER_DURATION_MS,
  MAGNET_DURATION_MS,
  PowerUpSystem,
  SLOW_TIME_DURATION_MS,
  SLOW_TIME_WORLD_SCALE,
} from '../src/systems/PowerUpSystem';
import { BIG_PLATE_DEF, SLOW_TIME_DEF } from '../src/types/game';

describe('PowerUpSystem', () => {
  it('activates Milo Dinosaur magnet for 5000ms and expires cleanly', () => {
    const sys = new PowerUpSystem();
    expect(sys.isMagnetActive()).toBe(false);
    expect(sys.getMagnetSecondsLeft()).toBe(0);

    sys.activateMagnet();
    expect(sys.isMagnetActive()).toBe(true);
    expect(sys.getMagnetSecondsLeft()).toBe(MAGNET_DURATION_MS / 1000);

    const mid = sys.update(2500);
    expect(mid.magnetEnded).toBe(false);
    expect(sys.isMagnetActive()).toBe(true);
    expect(sys.getMagnetSecondsLeft()).toBeCloseTo(2.5, 5);

    const end = sys.update(2500);
    expect(end.magnetEnded).toBe(true);
    expect(sys.isMagnetActive()).toBe(false);
    expect(sys.getMagnetSecondsLeft()).toBe(0);
  });

  it('activates Slow-Motion Time for 5500ms at 0.52x world time scale and expires cleanly', () => {
    expect(SLOW_TIME_DURATION_MS).toBe(5500);
    expect(SLOW_TIME_WORLD_SCALE).toBe(0.52);
    expect(SLOW_TIME_DEF).toMatchObject({
      key: 'slow-time',
      label: 'Slow-Mo Clock',
      points: 45,
      kind: 'powerup-slow',
    });

    const sys = new PowerUpSystem();
    expect(sys.isSlowTimeActive()).toBe(false);
    expect(sys.getSlowTimeSecondsLeft()).toBe(0);
    expect(sys.getWorldTimeScale()).toBe(1.0);

    sys.activateSlowTime();
    expect(sys.isSlowTimeActive()).toBe(true);
    expect(sys.getSlowTimeSecondsLeft()).toBeCloseTo(5.5, 5);
    expect(sys.getWorldTimeScale()).toBe(0.52);

    const mid = sys.update(2500);
    expect(mid.slowTimeEnded).toBe(false);
    expect(sys.isSlowTimeActive()).toBe(true);
    expect(sys.getSlowTimeSecondsLeft()).toBeCloseTo(3.0, 5);
    expect(sys.getWorldTimeScale()).toBe(0.52);

    const end = sys.update(3000);
    expect(end.slowTimeEnded).toBe(true);
    expect(sys.isSlowTimeActive()).toBe(false);
    expect(sys.getSlowTimeSecondsLeft()).toBe(0);
    expect(sys.getWorldTimeScale()).toBe(1.0);
  });

  it('activates Bigger Plate for 7000ms with +24px tray width bonus and expires cleanly', () => {
    expect(BIG_PLATE_DURATION_MS).toBe(7000);
    expect(BIG_PLATE_WIDTH_BONUS).toBe(24);
    expect(BIG_PLATE_DEF).toMatchObject({
      key: 'big-plate',
      label: 'Big Dulang Plate',
      points: 45,
      kind: 'powerup-bigplate',
    });

    const sys = new PowerUpSystem();
    expect(sys.isBigPlateActive()).toBe(false);
    expect(sys.getBigPlateSecondsLeft()).toBe(0);
    expect(sys.getBigPlateWidthBonus()).toBe(0);

    sys.activateBigPlate();
    expect(sys.isBigPlateActive()).toBe(true);
    expect(sys.getBigPlateSecondsLeft()).toBeCloseTo(7.0, 5);
    expect(sys.getBigPlateWidthBonus()).toBe(24);

    const mid = sys.update(3500);
    expect(mid.bigPlateEnded).toBe(false);
    expect(sys.isBigPlateActive()).toBe(true);
    expect(sys.getBigPlateSecondsLeft()).toBeCloseTo(3.5, 5);
    expect(sys.getBigPlateWidthBonus()).toBe(24);

    const end = sys.update(3500);
    expect(end.bigPlateEnded).toBe(true);
    expect(sys.isBigPlateActive()).toBe(false);
    expect(sys.getBigPlateSecondsLeft()).toBe(0);
    expect(sys.getBigPlateWidthBonus()).toBe(0);
  });

  it('triggers Sambal Fever at combo >= 20 for 6000ms with 2x score factor', () => {
    const sys = new PowerUpSystem();
    expect(sys.isFeverActive()).toBe(false);
    expect(sys.getScoreFactor()).toBe(1);

    expect(sys.checkFeverTrigger(19)).toBe(false);
    expect(sys.isFeverActive()).toBe(false);

    expect(sys.checkFeverTrigger(20)).toBe(true);
    expect(sys.isFeverActive()).toBe(true);
    expect(sys.getFeverSecondsLeft()).toBe(FEVER_DURATION_MS / 1000);
    expect(sys.getScoreFactor()).toBe(2);

    // Does not re-trigger while already active
    expect(sys.checkFeverTrigger(25)).toBe(false);

    const mid = sys.update(3000);
    expect(mid.feverEnded).toBe(false);
    expect(sys.getFeverSecondsLeft()).toBeCloseTo(3.0, 5);

    const end = sys.update(3000);
    expect(end.feverEnded).toBe(true);
    expect(sys.isFeverActive()).toBe(false);
    expect(sys.getScoreFactor()).toBe(1);
  });

  it('re-arms Sambal Fever after expiry on +15 streak OR after combo drops below 20 and rebuilds to 20', () => {
    const sys = new PowerUpSystem();

    // First trigger at combo 20
    expect(sys.checkFeverTrigger(20)).toBe(true);
    sys.update(FEVER_DURATION_MS);
    expect(sys.isFeverActive()).toBe(false);

    // Still on streak: needs +15 more (combo 35) to trigger again
    expect(sys.checkFeverTrigger(34)).toBe(false);
    expect(sys.checkFeverTrigger(35)).toBe(true);
    expect(sys.isFeverActive()).toBe(true);

    // Expire second fever, drop combo to 0, then rebuild back to 20
    sys.update(FEVER_DURATION_MS);
    expect(sys.checkFeverTrigger(0)).toBe(false);
    expect(sys.checkFeverTrigger(19)).toBe(false);
    expect(sys.checkFeverTrigger(20)).toBe(true);
    expect(sys.isFeverActive()).toBe(true);
  });

  it('reset clears active magnet, slowTime, bigPlate, fever, and re-arms fever threshold to 20', () => {
    const sys = new PowerUpSystem();
    sys.activateMagnet();
    sys.activateSlowTime();
    sys.activateBigPlate();
    sys.checkFeverTrigger(22);
    expect(sys.isMagnetActive()).toBe(true);
    expect(sys.isSlowTimeActive()).toBe(true);
    expect(sys.isBigPlateActive()).toBe(true);
    expect(sys.isFeverActive()).toBe(true);

    sys.reset();
    expect(sys.isMagnetActive()).toBe(false);
    expect(sys.isSlowTimeActive()).toBe(false);
    expect(sys.isBigPlateActive()).toBe(false);
    expect(sys.getWorldTimeScale()).toBe(1.0);
    expect(sys.getBigPlateWidthBonus()).toBe(0);
    expect(sys.isFeverActive()).toBe(false);
    expect(sys.getScoreFactor()).toBe(1);
    expect(sys.checkFeverTrigger(20)).toBe(true);
  });
});

describe('Power-up spawn helpers', () => {
  it('canSpawnKopiO only allows spawning when player has lost at least 1 life and is alive', () => {
    expect(canSpawnKopiO(3, 3)).toBe(false);
    expect(canSpawnKopiO(2, 3)).toBe(true);
    expect(canSpawnKopiO(1, 3)).toBe(true);
    expect(canSpawnKopiO(0, 3)).toBe(false);
  });

  it('canSpawnMiloDino, canSpawnSlowTime, and canSpawnBigPlate prevent duplicate active spawns', () => {
    expect(canSpawnMiloDino(false)).toBe(true);
    expect(canSpawnMiloDino(true)).toBe(false);
    expect(canSpawnSlowTime(false)).toBe(true);
    expect(canSpawnSlowTime(true)).toBe(false);
    expect(canSpawnBigPlate(false)).toBe(true);
    expect(canSpawnBigPlate(true)).toBe(false);
  });
});
