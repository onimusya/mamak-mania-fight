import { describe, expect, it } from 'vitest';
import {
  CHEF_KEYS,
  computeLevelForProgress,
  getLevelConfig,
} from '../src/systems/LevelSystem';
import {
  CHAR_KWAY_TEOW_DEF,
  getFoodsForModeAndLevel,
  KUIH_LAPIS_DEF,
  LEVEL_EXTRA_FOODS,
  ROTI_TISSUE_DEF,
} from '../src/types/game';

describe('LevelSystem', () => {
  it('computes level thresholds accurately from score and survival time', () => {
    // LV. 1
    expect(computeLevelForProgress(0, 0)).toBe(1);
    expect(computeLevelForProgress(399, 27.9)).toBe(1);
    expect(computeLevelForProgress(-100, -5)).toBe(1);

    // LV. 2 (score >= 400 OR elapsed >= 28s)
    expect(computeLevelForProgress(400, 0)).toBe(2);
    expect(computeLevelForProgress(0, 28)).toBe(2);
    expect(computeLevelForProgress(999, 59.9)).toBe(2);

    // LV. 3 (score >= 1000 OR elapsed >= 60s)
    expect(computeLevelForProgress(1000, 0)).toBe(3);
    expect(computeLevelForProgress(0, 60)).toBe(3);
    expect(computeLevelForProgress(1799, 94.9)).toBe(3);

    // LV. 4 (score >= 1800 OR elapsed >= 95s)
    expect(computeLevelForProgress(1800, 0)).toBe(4);
    expect(computeLevelForProgress(0, 95)).toBe(4);
    expect(computeLevelForProgress(2799, 139.9)).toBe(4);

    // LV. 5+ (every +1000 pts beyond 1800 OR +45s beyond 95s)
    expect(computeLevelForProgress(2800, 0)).toBe(5);
    expect(computeLevelForProgress(0, 140)).toBe(5);
    expect(computeLevelForProgress(3800, 0)).toBe(6);
    expect(computeLevelForProgress(0, 185)).toBe(6);
    expect(computeLevelForProgress(4800, 20)).toBe(7);
  });

  it('returns the expected 4 Malaysian Chefs for LV. 1 to LV. 4', () => {
    expect(CHEF_KEYS).toEqual(['chef', 'chef-leha', 'chef-raju', 'chef-sifu']);

    const lv1 = getLevelConfig(1);
    expect(lv1.chefKey).toBe('chef');
    expect(lv1.chefName).toBe('PAKCIK ALI');
    expect(lv1.title).toBe('CLASSIC MAMAK');
    expect(lv1.throwIntervalFactor).toBe(1.0);
    expect(lv1.doubleThrowChance).toBe(0);
    expect(lv1.newDishLabel).toBeNull();

    const lv2 = getLevelConfig(2);
    expect(lv2.chefKey).toBe('chef-leha');
    expect(lv2.chefName).toBe('MAKCIK LEHA');
    expect(lv2.title).toBe('KUIH & WOK QUEEN');
    expect(lv2.throwIntervalFactor).toBe(0.9);
    expect(lv2.doubleThrowChance).toBe(0.22);
    expect(lv2.spreadFactor).toBe(1.08);
    expect(lv2.paceSpeedFactor).toBe(1.12);
    expect(lv2.newDishLabel).toBe('KUIH LAPIS');

    const lv3 = getLevelConfig(3);
    expect(lv3.chefKey).toBe('chef-raju');
    expect(lv3.chefName).toBe('CHEF RAJU');
    expect(lv3.title).toBe('TARIK ACROBAT');
    expect(lv3.throwIntervalFactor).toBe(0.82);
    expect(lv3.doubleThrowChance).toBe(0.28);
    expect(lv3.spreadFactor).toBe(1.24);
    expect(lv3.paceSpeedFactor).toBe(1.24);
    expect(lv3.newDishLabel).toBe('ROTI TISSUE');

    const lv4 = getLevelConfig(4);
    expect(lv4.chefKey).toBe('chef-sifu');
    expect(lv4.chefName).toBe('MASTER SIFU');
    expect(lv4.title).toBe('WOK HEI LEGEND');
    expect(lv4.throwIntervalFactor).toBe(0.74);
    expect(lv4.doubleThrowChance).toBe(0.35);
    expect(lv4.spreadFactor).toBe(1.35);
    expect(lv4.paceSpeedFactor).toBe(1.35);
    expect(lv4.newDishLabel).toBe('CHAR KWAY TEOW');
  });

  it('scales endless LV. 5+ gently and respects caps while keeping Master Sifu', () => {
    const lv5 = getLevelConfig(5);
    expect(lv5.level).toBe(5);
    expect(lv5.chefKey).toBe('chef-sifu');
    expect(lv5.chefName).toBe('MASTER SIFU');
    expect(lv5.throwIntervalFactor).toBe(0.7);
    expect(lv5.doubleThrowChance).toBe(0.38);
    expect(lv5.newDishLabel).toBeNull();

    const lv6 = getLevelConfig(6);
    expect(lv6.throwIntervalFactor).toBe(0.66);
    expect(lv6.doubleThrowChance).toBe(0.41);

    const lv20 = getLevelConfig(20);
    expect(lv20.chefKey).toBe('chef-sifu');
    expect(lv20.throwIntervalFactor).toBe(0.6);
    expect(lv20.doubleThrowChance).toBe(0.45);
    expect(lv20.spreadFactor).toBeLessThanOrEqual(1.45);
    expect(lv20.paceSpeedFactor).toBeLessThanOrEqual(1.55);
  });

  it('unlocks extra Malaysian dishes progressively via getFoodsForModeAndLevel', () => {
    expect(LEVEL_EXTRA_FOODS).toEqual([
      KUIH_LAPIS_DEF,
      ROTI_TISSUE_DEF,
      CHAR_KWAY_TEOW_DEF,
    ]);

    const mamakLv1 = getFoodsForModeAndLevel('mamak', 1).map((f) => f.key);
    expect(mamakLv1).toEqual(['roti-canai', 'nasi-lemak', 'satay', 'karipap']);

    const mamakLv2 = getFoodsForModeAndLevel('mamak', 2).map((f) => f.key);
    expect(mamakLv2).toContain('kuih-lapis');
    expect(mamakLv2).not.toContain('roti-tissue');
    expect(mamakLv2).not.toContain('char-kway-teow');

    const mamakLv3 = getFoodsForModeAndLevel('mamak', 3).map((f) => f.key);
    expect(mamakLv3).toContain('kuih-lapis');
    expect(mamakLv3).toContain('roti-tissue');
    expect(mamakLv3).not.toContain('char-kway-teow');

    const pasarLv4 = getFoodsForModeAndLevel('pasar-malam', 4).map((f) => f.key);
    expect(pasarLv4).toEqual([
      'ramly-burger',
      'apam-balik',
      'cendol',
      'keropok-lekor',
      'kuih-lapis',
      'roti-tissue',
      'char-kway-teow',
    ]);
  });
});
