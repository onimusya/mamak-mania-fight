import { describe, expect, it } from 'vitest';
import {
  canSpawnKopiO,
  canSpawnMiloDino,
  FEVER_DURATION_MS,
  MAGNET_DURATION_MS,
  PowerUpSystem,
} from '../src/systems/PowerUpSystem';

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

  it('reset clears active magnet, fever, and re-arms fever threshold to 20', () => {
    const sys = new PowerUpSystem();
    sys.activateMagnet();
    sys.checkFeverTrigger(22);
    expect(sys.isMagnetActive()).toBe(true);
    expect(sys.isFeverActive()).toBe(true);

    sys.reset();
    expect(sys.isMagnetActive()).toBe(false);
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

  it('canSpawnMiloDino only allows spawning when magnet is not currently active', () => {
    expect(canSpawnMiloDino(false)).toBe(true);
    expect(canSpawnMiloDino(true)).toBe(false);
  });
});
