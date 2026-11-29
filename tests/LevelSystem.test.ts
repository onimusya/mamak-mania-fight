import { describe, expect, it } from 'vitest';
import {
  CHEF_KEYS,
  computeLevelForProgress,
  ENDLESS_LEVEL_XP_STEP,
  getLevelConfig,
  getRestaurantForModeAndLevel,
  getXpProgressForTotal,
  LEVEL_XP_THRESHOLDS,
  XP_REWARDS,
} from '../src/systems/LevelSystem';
import {
  CHAR_KWAY_TEOW_DEF,
  FLAMING_WOK_HAZARD,
  getFoodsForModeAndLevel,
  getHazardsForModeAndLevel,
  GRENADE_HAZARD,
  KUIH_LAPIS_DEF,
  LEVEL_EXTRA_FOODS,
  ROCKET_HAZARD,
  ROTI_TISSUE_DEF,
} from '../src/types/game';

describe('LevelSystem', () => {
  it('defines slower, meaningful XP rewards and cumulative thresholds', () => {
    expect(XP_REWARDS).toEqual({
      food: 16,
      bonus: 45,
      powerup: 22,
      vipOrder: 85,
      perSecond: 2,
    });
    expect(LEVEL_XP_THRESHOLDS).toEqual([0, 360, 880, 1560]);
    expect(ENDLESS_LEVEL_XP_STEP).toBe(850);
  });

  it('computes XP progress accurately across LV. 1 to LV. 6+ with clamped ratio', () => {
    // Negative / invalid XP safely clamps to LV. 1 at 0
    expect(getXpProgressForTotal(-100)).toEqual({
      level: 1,
      currentLevelXp: 0,
      xpForNextLevel: 360,
      ratio: 0,
    });
    expect(getXpProgressForTotal(Number.NaN)).toEqual({
      level: 1,
      currentLevelXp: 0,
      xpForNextLevel: 360,
      ratio: 0,
    });

    // LV. 1 (0..359)
    expect(getXpProgressForTotal(0)).toEqual({
      level: 1,
      currentLevelXp: 0,
      xpForNextLevel: 360,
      ratio: 0,
    });
    expect(getXpProgressForTotal(180)).toEqual({
      level: 1,
      currentLevelXp: 180,
      xpForNextLevel: 360,
      ratio: 0.5,
    });
    const lv1NearCap = getXpProgressForTotal(359);
    expect(lv1NearCap.level).toBe(1);
    expect(lv1NearCap.currentLevelXp).toBe(359);
    expect(lv1NearCap.xpForNextLevel).toBe(360);
    expect(lv1NearCap.ratio).toBeGreaterThan(0.99);
    expect(lv1NearCap.ratio).toBeLessThan(1);

    // LV. 2 (360..879, span 520)
    expect(getXpProgressForTotal(360)).toEqual({
      level: 2,
      currentLevelXp: 0,
      xpForNextLevel: 520,
      ratio: 0,
    });
    expect(getXpProgressForTotal(620)).toEqual({
      level: 2,
      currentLevelXp: 260,
      xpForNextLevel: 520,
      ratio: 0.5,
    });
    expect(getXpProgressForTotal(879).level).toBe(2);

    // LV. 3 (880..1559, span 680)
    expect(getXpProgressForTotal(880)).toEqual({
      level: 3,
      currentLevelXp: 0,
      xpForNextLevel: 680,
      ratio: 0,
    });
    expect(getXpProgressForTotal(1220)).toEqual({
      level: 3,
      currentLevelXp: 340,
      xpForNextLevel: 680,
      ratio: 0.5,
    });
    expect(getXpProgressForTotal(1559).level).toBe(3);

    // LV. 4 (1560..2409, span 850)
    expect(getXpProgressForTotal(1560)).toEqual({
      level: 4,
      currentLevelXp: 0,
      xpForNextLevel: 850,
      ratio: 0,
    });
    expect(getXpProgressForTotal(1985)).toEqual({
      level: 4,
      currentLevelXp: 425,
      xpForNextLevel: 850,
      ratio: 0.5,
    });

    // LV. 5 (2410..3259, span 850)
    expect(getXpProgressForTotal(2410)).toEqual({
      level: 5,
      currentLevelXp: 0,
      xpForNextLevel: 850,
      ratio: 0,
    });

    // LV. 6 (3260..4109, span 850)
    const lv6 = getXpProgressForTotal(3260 + 212.5);
    expect(lv6.level).toBe(6);
    expect(lv6.currentLevelXp).toBe(212.5);
    expect(lv6.xpForNextLevel).toBe(850);
    expect(lv6.ratio).toBe(0.25);
  });

  it('retains computeLevelForProgress legacy helper cleanly', () => {
    expect(computeLevelForProgress(0, 0)).toBe(1);
    expect(computeLevelForProgress(400, 0)).toBe(2);
    expect(computeLevelForProgress(1000, 0)).toBe(3);
    expect(computeLevelForProgress(1800, 0)).toBe(4);
    expect(computeLevelForProgress(2800, 0)).toBe(5);
  });

  it('maps each mode and level to the correct Malaysian restaurant stage and counter geometry', () => {
    expect(getRestaurantForModeAndLevel('mamak', 1)).toMatchObject({
      bgKey: 'bg-mamak-day',
      restaurantName: 'MAMAK STALL',
      chefY: 98,
      throwOriginY: 108,
      counterCropY: 115,
      counterCropH: 48,
      newHazardLabel: null,
    });

    expect(getRestaurantForModeAndLevel('pasar-malam', 1)).toMatchObject({
      bgKey: 'bg-pasar-malam',
      restaurantName: 'PASAR MALAM',
      chefY: 68,
      throwOriginY: 78,
      counterCropY: 82,
      counterCropH: 32,
      newHazardLabel: null,
    });

    expect(getRestaurantForModeAndLevel('mamak', 2)).toMatchObject({
      bgKey: 'bg-kopitiam-lv2',
      restaurantName: 'NYONYA KOPITIAM',
      chefY: 134,
      throwOriginY: 144,
      counterCropY: 152,
      counterCropH: 52,
      newHazardLabel: 'GRENADES',
    });

    expect(getRestaurantForModeAndLevel('pasar-malam', 3)).toMatchObject({
      bgKey: 'bg-hawker-lv3',
      restaurantName: 'JALAN ALOR HAWKER',
      chefY: 148,
      throwOriginY: 158,
      counterCropY: 166,
      counterCropH: 52,
      newHazardLabel: 'ROCKETS',
    });

    expect(getRestaurantForModeAndLevel('mamak', 4)).toMatchObject({
      bgKey: 'bg-wokhei-lv4',
      restaurantName: 'WOK HEI ROOFTOP',
      chefY: 98,
      throwOriginY: 108,
      counterCropY: 115,
      counterCropH: 48,
      newHazardLabel: 'FLAMING WOKS',
    });

    expect(getRestaurantForModeAndLevel('mamak', 6)).toMatchObject({
      bgKey: 'bg-wokhei-lv4',
      restaurantName: 'WOK HEI ROOFTOP',
      chefY: 98,
      throwOriginY: 108,
      counterCropY: 115,
      counterCropH: 48,
      newHazardLabel: null,
    });
  });

  it('unlocks new damaging hazards progressively via getHazardsForModeAndLevel', () => {
    expect(GRENADE_HAZARD.key).toBe('grenade');
    expect(GRENADE_HAZARD.kind).toBe('hazard');
    expect(ROCKET_HAZARD.key).toBe('rocket');
    expect(ROCKET_HAZARD.kind).toBe('hazard');
    expect(FLAMING_WOK_HAZARD.key).toBe('flaming-wok');
    expect(FLAMING_WOK_HAZARD.kind).toBe('hazard');

    expect(getHazardsForModeAndLevel('mamak', 1).map((h) => h.key)).toEqual(['bomb']);
    expect(getHazardsForModeAndLevel('pasar-malam', 1).map((h) => h.key)).toEqual(['mercun']);

    expect(getHazardsForModeAndLevel('mamak', 2).map((h) => h.key)).toEqual([
      'bomb',
      'grenade',
    ]);
    expect(getHazardsForModeAndLevel('mamak', 3).map((h) => h.key)).toEqual([
      'bomb',
      'grenade',
      'rocket',
    ]);
    expect(getHazardsForModeAndLevel('mamak', 4).map((h) => h.key)).toEqual([
      'bomb',
      'grenade',
      'rocket',
      'flaming-wok',
    ]);
    expect(getHazardsForModeAndLevel('pasar-malam', 5).map((h) => h.key)).toEqual([
      'mercun',
      'grenade',
      'rocket',
      'flaming-wok',
    ]);
  });

  it('returns the expected 4 Malaysian Chefs and restaurant stages for LV. 1 to LV. 4', () => {
    expect(CHEF_KEYS).toEqual(['chef', 'chef-leha', 'chef-raju', 'chef-sifu']);

    const lv1 = getLevelConfig(1, 'mamak');
    expect(lv1.chefKey).toBe('chef');
    expect(lv1.chefName).toBe('PAKCIK ALI');
    expect(lv1.restaurant.bgKey).toBe('bg-mamak-day');

    const lv2 = getLevelConfig(2, 'mamak');
    expect(lv2.chefKey).toBe('chef-leha');
    expect(lv2.chefName).toBe('MAKCIK LEHA');
    expect(lv2.restaurant.bgKey).toBe('bg-kopitiam-lv2');
    expect(lv2.newDishLabel).toBe('KUIH LAPIS');

    const lv3 = getLevelConfig(3, 'mamak');
    expect(lv3.chefKey).toBe('chef-raju');
    expect(lv3.chefName).toBe('CHEF RAJU');
    expect(lv3.restaurant.bgKey).toBe('bg-hawker-lv3');
    expect(lv3.newDishLabel).toBe('ROTI TISSUE');

    const lv4 = getLevelConfig(4, 'mamak');
    expect(lv4.chefKey).toBe('chef-sifu');
    expect(lv4.chefName).toBe('MASTER SIFU');
    expect(lv4.restaurant.bgKey).toBe('bg-wokhei-lv4');
    expect(lv4.newDishLabel).toBe('CHAR KWAY TEOW');
  });

  it('scales endless LV. 5+ gently and respects caps while keeping Master Sifu', () => {
    const lv5 = getLevelConfig(5);
    expect(lv5.level).toBe(5);
    expect(lv5.chefKey).toBe('chef-sifu');
    expect(lv5.throwIntervalFactor).toBe(0.7);
    expect(lv5.doubleThrowChance).toBe(0.38);
    expect(lv5.newDishLabel).toBeNull();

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

    expect(getFoodsForModeAndLevel('mamak', 1).map((f) => f.key)).toEqual([
      'roti-canai',
      'nasi-lemak',
      'satay',
      'karipap',
    ]);
    expect(getFoodsForModeAndLevel('mamak', 2).map((f) => f.key)).toContain('kuih-lapis');
    expect(getFoodsForModeAndLevel('mamak', 3).map((f) => f.key)).toContain('roti-tissue');
    expect(getFoodsForModeAndLevel('pasar-malam', 4).map((f) => f.key)).toEqual([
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
