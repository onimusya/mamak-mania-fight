import { describe, expect, it } from 'vitest';
import { getMultiplierForCombo, ScoreSystem } from '../src/systems/ScoreSystem';

describe('getMultiplierForCombo', () => {
  it('returns exact multiplier tiers (0-4 -> x1, 5-9 -> x2, 10-19 -> x3, 20+ -> x5)', () => {
    expect(getMultiplierForCombo(0)).toBe(1);
    expect(getMultiplierForCombo(4)).toBe(1);
    expect(getMultiplierForCombo(5)).toBe(2);
    expect(getMultiplierForCombo(9)).toBe(2);
    expect(getMultiplierForCombo(10)).toBe(3);
    expect(getMultiplierForCombo(19)).toBe(3);
    expect(getMultiplierForCombo(20)).toBe(5);
    expect(getMultiplierForCombo(45)).toBe(5);
  });
});

describe('ScoreSystem', () => {
  it('starts with 0 score, 0 combo, 0 maxCombo, and 3 lives', () => {
    const sys = new ScoreSystem();
    expect(sys.score).toBe(0);
    expect(sys.combo).toBe(0);
    expect(sys.maxCombo).toBe(0);
    expect(sys.lives).toBe(3);
    expect(sys.multiplier).toBe(1);
    expect(sys.isGameOver).toBe(false);
  });

  it('increments combo, updates maxCombo, and applies multiplier tiers on catchFood', () => {
    const sys = new ScoreSystem();

    // Catches 1..4 -> x1
    for (let i = 1; i <= 4; i++) {
      const res = sys.catchFood(20);
      expect(res.combo).toBe(i);
      expect(res.multiplier).toBe(1);
      expect(res.pointsAdded).toBe(20);
    }
    expect(sys.score).toBe(80);

    // 5th catch -> x2
    const fifth = sys.catchFood(30);
    expect(fifth.combo).toBe(5);
    expect(fifth.multiplier).toBe(2);
    expect(fifth.pointsAdded).toBe(60);
    expect(sys.score).toBe(140);

    // Bonus combo (+3 like Teh Tarik) jumps from 5 -> 9 (still x2), then 10 -> x3
    const bonus = sys.catchFood(150, 3);
    expect(bonus.combo).toBe(9);
    expect(bonus.multiplier).toBe(2);
    expect(bonus.pointsAdded).toBe(300);

    const tenth = sys.catchFood(40);
    expect(tenth.combo).toBe(10);
    expect(tenth.multiplier).toBe(3);
    expect(tenth.pointsAdded).toBe(120);
    expect(sys.maxCombo).toBe(10);

    // Jump to 20+ -> x5
    const big = sys.catchFood(20, 10);
    expect(big.combo).toBe(21);
    expect(big.multiplier).toBe(5);
    expect(big.pointsAdded).toBe(100);
    expect(sys.maxCombo).toBe(21);
  });

  it('missFood resets combo to 0 ONLY and never reduces lives', () => {
    const sys = new ScoreSystem(3);
    sys.catchFood(30, 5);
    expect(sys.combo).toBe(6);
    expect(sys.lives).toBe(3);

    sys.missFood();
    expect(sys.combo).toBe(0);
    expect(sys.multiplier).toBe(1);
    expect(sys.maxCombo).toBe(6);
    expect(sys.lives).toBe(3);
    expect(sys.isGameOver).toBe(false);
  });

  it('hitBomb deducts 1 life, resets combo, clamps lives at 0, and signals game over', () => {
    const sys = new ScoreSystem(3);
    sys.catchFood(40, 4);
    expect(sys.combo).toBe(5);

    const hit1 = sys.hitBomb();
    expect(hit1).toEqual({ lives: 2, isGameOver: false });
    expect(sys.combo).toBe(0);

    const hit2 = sys.hitBomb();
    expect(hit2).toEqual({ lives: 1, isGameOver: false });

    const hit3 = sys.hitBomb();
    expect(hit3).toEqual({ lives: 0, isGameOver: true });
    expect(sys.isGameOver).toBe(true);

    // Further bomb hits do not go negative
    const hit4 = sys.hitBomb();
    expect(hit4).toEqual({ lives: 0, isGameOver: true });
    expect(sys.lives).toBe(0);
  });

  it('reset restores initial state cleanly', () => {
    const sys = new ScoreSystem(3);
    sys.catchFood(50, 5);
    sys.hitBomb();
    sys.reset();

    expect(sys.score).toBe(0);
    expect(sys.combo).toBe(0);
    expect(sys.maxCombo).toBe(0);
    expect(sys.lives).toBe(3);
    expect(sys.isGameOver).toBe(false);
  });

  it('healLife restores +1 life up to maxLives (3) and reports healed flag accurately', () => {
    const sys = new ScoreSystem(3);
    expect(sys.maxLives).toBe(3);

    // Already full -> no heal
    expect(sys.healLife()).toEqual({ lives: 3, healed: false });

    // Lose 2 lives -> heal twice, then cap at 3
    sys.hitBomb();
    sys.hitBomb();
    expect(sys.lives).toBe(1);

    expect(sys.healLife()).toEqual({ lives: 2, healed: true });
    expect(sys.lives).toBe(2);

    expect(sys.healLife()).toEqual({ lives: 3, healed: true });
    expect(sys.lives).toBe(3);

    expect(sys.healLife()).toEqual({ lives: 3, healed: false });
    expect(sys.lives).toBe(3);
  });

  it('catchFood applies optional feverFactor (e.g. 2x during Sambal Fever)', () => {
    const sys = new ScoreSystem(3);

    // Build to combo 19 first
    sys.catchFood(20, 18); // combo 19 -> x3
    const beforeScore = sys.score;

    // 20th catch with feverFactor = 2 -> base 30 * x5 * 2 = 300
    const feverCatch = sys.catchFood(30, 0, 2);
    expect(feverCatch.combo).toBe(20);
    expect(feverCatch.multiplier).toBe(5);
    expect(feverCatch.pointsAdded).toBe(300);
    expect(feverCatch.score).toBe(beforeScore + 300);

    // Invalid/non-positive feverFactor falls back safely to 1
    const fallbackCatch = sys.catchFood(20, 0, 0);
    expect(fallbackCatch.pointsAdded).toBe(100);
  });
});
