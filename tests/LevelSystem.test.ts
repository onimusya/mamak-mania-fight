import { describe, expect, it } from 'vitest';
import {
  CHEF_KEYS,
  computeLevelForProgress,
  getLevelConfig,
  getRestaurantForModeAndLevel,
  getRestaurantTierForLevel,
  getXpNeededForLevel,
  getXpProgressForTotal,
  LEVELS_PER_RESTAURANT,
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
  it('defines 5-level restaurant cadence and smooth per-level XP curve', () => {
    expect(LEVELS_PER_RESTAURANT).toBe(5);
    expect(XP_REWARDS).toEqual({
      food: 16,
      bonus: 45,
      powerup: 22,
      vipOrder: 85,
      perSecond: 2,
    });

    expect(getXpNeededForLevel(1)).toBe(220);
    expect(getXpNeededForLevel(2)).toBe(280);
    expect(getXpNeededForLevel(3)).toBe(340);
    expect(getXpNeededForLevel(4)).toBe(400);
    expect(getXpNeededForLevel(5)).toBe(460);
    expect(getXpNeededForLevel(6)).toBe(520);
  });

  it('maps levels to restaurant tiers cleanly every 5 levels (LV. 1-5, 6-10, 11-15, 16+)', () => {
    expect(getRestaurantTierForLevel(0)).toBe(0);
    expect(getRestaurantTierForLevel(Number.NaN)).toBe(0);

    for (let lv = 1; lv <= 5; lv++) {
      expect(getRestaurantTierForLevel(lv)).toBe(0);
    }
    for (let lv = 6; lv <= 10; lv++) {
      expect(getRestaurantTierForLevel(lv)).toBe(1);
    }
    for (let lv = 11; lv <= 15; lv++) {
      expect(getRestaurantTierForLevel(lv)).toBe(2);
    }
    for (const lv of [16, 17, 20, 35]) {
      expect(getRestaurantTierForLevel(lv)).toBe(3);
    }
  });

  it('computes XP progress accurately across LV. 1 to LV. 6+ with clamped ratio', () => {
    // Negative / invalid XP safely clamps to LV. 1 at 0
    expect(getXpProgressForTotal(-100)).toEqual({
      level: 1,
      currentLevelXp: 0,
      xpForNextLevel: 220,
      ratio: 0,
    });
    expect(getXpProgressForTotal(Number.NaN)).toEqual({
      level: 1,
      currentLevelXp: 0,
      xpForNextLevel: 220,
      ratio: 0,
    });

    // LV. 1 (0..219, span 220)
    expect(getXpProgressForTotal(0)).toEqual({
      level: 1,
      currentLevelXp: 0,
      xpForNextLevel: 220,
      ratio: 0,
    });
    expect(getXpProgressForTotal(110)).toEqual({
      level: 1,
      currentLevelXp: 110,
      xpForNextLevel: 220,
      ratio: 0.5,
    });
    const lv1NearCap = getXpProgressForTotal(219);
    expect(lv1NearCap.level).toBe(1);
    expect(lv1NearCap.currentLevelXp).toBe(219);
    expect(lv1NearCap.xpForNextLevel).toBe(220);
    expect(lv1NearCap.ratio).toBeGreaterThan(0.99);
    expect(lv1NearCap.ratio).toBeLessThan(1);

    // LV. 2 (220..499, span 280)
    expect(getXpProgressForTotal(220)).toEqual({
      level: 2,
      currentLevelXp: 0,
      xpForNextLevel: 280,
      ratio: 0,
    });
    expect(getXpProgressForTotal(360)).toEqual({
      level: 2,
      currentLevelXp: 140,
      xpForNextLevel: 280,
      ratio: 0.5,
    });
    expect(getXpProgressForTotal(499).level).toBe(2);

    // LV. 3 (500..839, span 340)
    expect(getXpProgressForTotal(500)).toEqual({
      level: 3,
      currentLevelXp: 0,
      xpForNextLevel: 340,
      ratio: 0,
    });

    // LV. 4 (840..1239, span 400)
    expect(getXpProgressForTotal(840)).toEqual({
      level: 4,
      currentLevelXp: 0,
      xpForNextLevel: 400,
      ratio: 0,
    });

    // LV. 5 (1240..1699, span 460)
    expect(getXpProgressForTotal(1240)).toEqual({
      level: 5,
      currentLevelXp: 0,
      xpForNextLevel: 460,
      ratio: 0,
    });
    expect(getXpProgressForTotal(1699).level).toBe(5);

    // LV. 6 (1700..2219, span 520 -> Tier 1 Nyonya Kopitiam!)
    const lv6 = getXpProgressForTotal(1700 + 130);
    expect(lv6).toEqual({
      level: 6,
      currentLevelXp: 130,
      xpForNextLevel: 520,
      ratio: 0.25,
    });
  });

  it('retains computeLevelForProgress legacy helper cleanly', () => {
    expect(computeLevelForProgress(0, 0)).toBe(1);
    expect(computeLevelForProgress(400, 0)).toBe(2);
    expect(computeLevelForProgress(1000, 0)).toBe(3);
    expect(computeLevelForProgress(1800, 0)).toBe(4);
    expect(computeLevelForProgress(2800, 0)).toBe(5);
  });

  it('changes restaurant ONLY at LV. 6, LV. 11, and LV. 16', () => {
    // LV. 1..5 stay on Mamak Stall / Pasar Malam
    for (let lv = 1; lv <= 5; lv++) {
      expect(getRestaurantForModeAndLevel('mamak', lv)).toMatchObject({
        bgKey: 'bg-mamak-day',
        restaurantName: 'MAMAK STALL',
        chefY: 98,
        throwOriginY: 108,
        counterCropY: 115,
        counterCropH: 48,
        newHazardLabel: null,
      });
      expect(getRestaurantForModeAndLevel('pasar-malam', lv)).toMatchObject({
        bgKey: 'bg-pasar-malam',
        restaurantName: 'PASAR MALAM',
        chefY: 68,
        throwOriginY: 78,
        counterCropY: 82,
        counterCropH: 32,
        newHazardLabel: null,
      });
    }

    // LV. 6..10 -> Nyonya Kopitiam
    expect(getRestaurantForModeAndLevel('mamak', 6)).toMatchObject({
      bgKey: 'bg-kopitiam-lv2',
      restaurantName: 'NYONYA KOPITIAM',
      chefY: 134,
      throwOriginY: 144,
      counterCropY: 152,
      counterCropH: 52,
      newHazardLabel: 'GRENADES',
    });
    expect(getRestaurantForModeAndLevel('mamak', 10)).toMatchObject({
      bgKey: 'bg-kopitiam-lv2',
      restaurantName: 'NYONYA KOPITIAM',
      newHazardLabel: null,
    });

    // LV. 11..15 -> Jalan Alor Hawker
    expect(getRestaurantForModeAndLevel('pasar-malam', 11)).toMatchObject({
      bgKey: 'bg-hawker-lv3',
      restaurantName: 'JALAN ALOR HAWKER',
      chefY: 148,
      throwOriginY: 158,
      counterCropY: 166,
      counterCropH: 52,
      newHazardLabel: 'ROCKETS',
    });
    expect(getRestaurantForModeAndLevel('pasar-malam', 15)).toMatchObject({
      bgKey: 'bg-hawker-lv3',
      restaurantName: 'JALAN ALOR HAWKER',
      newHazardLabel: null,
    });

    // LV. 16+ -> Wok Hei Rooftop
    expect(getRestaurantForModeAndLevel('mamak', 16)).toMatchObject({
      bgKey: 'bg-wokhei-lv4',
      restaurantName: 'WOK HEI ROOFTOP',
      chefY: 98,
      throwOriginY: 108,
      counterCropY: 115,
      counterCropH: 48,
      newHazardLabel: 'FLAMING WOKS',
    });
    expect(getRestaurantForModeAndLevel('mamak', 22)).toMatchObject({
      bgKey: 'bg-wokhei-lv4',
      restaurantName: 'WOK HEI ROOFTOP',
      newHazardLabel: null,
    });
  });

  it('unlocks new damaging hazards by restaurant tier (LV. 1-5, 6-10, 11-15, 16+)', () => {
    expect(GRENADE_HAZARD.key).toBe('grenade');
    expect(GRENADE_HAZARD.kind).toBe('hazard');
    expect(ROCKET_HAZARD.key).toBe('rocket');
    expect(ROCKET_HAZARD.kind).toBe('hazard');
    expect(FLAMING_WOK_HAZARD.key).toBe('flaming-wok');
    expect(FLAMING_WOK_HAZARD.kind).toBe('hazard');

    expect(getHazardsForModeAndLevel('mamak', 1).map((h) => h.key)).toEqual(['bomb']);
    expect(getHazardsForModeAndLevel('mamak', 5).map((h) => h.key)).toEqual(['bomb']);
    expect(getHazardsForModeAndLevel('pasar-malam', 5).map((h) => h.key)).toEqual(['mercun']);

    expect(getHazardsForModeAndLevel('mamak', 6).map((h) => h.key)).toEqual(['bomb', 'grenade']);
    expect(getHazardsForModeAndLevel('mamak', 10).map((h) => h.key)).toEqual(['bomb', 'grenade']);

    expect(getHazardsForModeAndLevel('mamak', 11).map((h) => h.key)).toEqual([
      'bomb',
      'grenade',
      'rocket',
    ]);
    expect(getHazardsForModeAndLevel('mamak', 15).map((h) => h.key)).toEqual([
      'bomb',
      'grenade',
      'rocket',
    ]);

    expect(getHazardsForModeAndLevel('mamak', 16).map((h) => h.key)).toEqual([
      'bomb',
      'grenade',
      'rocket',
      'flaming-wok',
    ]);
    expect(getHazardsForModeAndLevel('pasar-malam', 20).map((h) => h.key)).toEqual([
      'mercun',
      'grenade',
      'rocket',
      'flaming-wok',
    ]);
  });

  it('advances Chefs at LV. 6, LV. 11, LV. 16 while scaling difficulty every single level', () => {
    expect(CHEF_KEYS).toEqual(['chef', 'chef-leha', 'chef-raju', 'chef-sifu']);

    const lv1 = getLevelConfig(1, 'mamak');
    const lv2 = getLevelConfig(2, 'mamak');
    const lv5 = getLevelConfig(5, 'mamak');
    expect(lv1.chefKey).toBe('chef');
    expect(lv2.chefKey).toBe('chef');
    expect(lv5.chefKey).toBe('chef');
    expect(lv5.restaurant.bgKey).toBe('bg-mamak-day');
    expect(lv2.throwIntervalFactor).toBeLessThan(lv1.throwIntervalFactor);
    expect(lv5.throwIntervalFactor).toBeLessThan(lv2.throwIntervalFactor);
    expect(lv5.paceSpeedFactor).toBeGreaterThan(lv1.paceSpeedFactor);

    const lv6 = getLevelConfig(6, 'mamak');
    expect(lv6.chefKey).toBe('chef-leha');
    expect(lv6.chefName).toBe('MAKCIK LEHA');
    expect(lv6.restaurant.bgKey).toBe('bg-kopitiam-lv2');
    expect(lv6.newDishLabel).toBe('KUIH LAPIS');
    expect(getLevelConfig(7, 'mamak').newDishLabel).toBeNull();
    expect(getLevelConfig(10, 'mamak').chefKey).toBe('chef-leha');

    const lv11 = getLevelConfig(11, 'mamak');
    expect(lv11.chefKey).toBe('chef-raju');
    expect(lv11.chefName).toBe('CHEF RAJU');
    expect(lv11.restaurant.bgKey).toBe('bg-hawker-lv3');
    expect(lv11.newDishLabel).toBe('ROTI TISSUE');
    expect(getLevelConfig(15, 'mamak').chefKey).toBe('chef-raju');

    const lv16 = getLevelConfig(16, 'mamak');
    expect(lv16.chefKey).toBe('chef-sifu');
    expect(lv16.chefName).toBe('MASTER SIFU');
    expect(lv16.restaurant.bgKey).toBe('bg-wokhei-lv4');
    expect(lv16.newDishLabel).toBe('CHAR KWAY TEOW');

    const lv30 = getLevelConfig(30, 'mamak');
    expect(lv30.chefKey).toBe('chef-sifu');
    expect(lv30.throwIntervalFactor).toBeGreaterThanOrEqual(0.58);
    expect(lv30.doubleThrowChance).toBeLessThanOrEqual(0.48);
    expect(lv30.spreadFactor).toBeLessThanOrEqual(1.48);
    expect(lv30.paceSpeedFactor).toBeLessThanOrEqual(1.58);
  });

  it('unlocks extra Malaysian dishes by restaurant tier via getFoodsForModeAndLevel', () => {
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
    expect(getFoodsForModeAndLevel('mamak', 5).map((f) => f.key)).toEqual([
      'roti-canai',
      'nasi-lemak',
      'satay',
      'karipap',
    ]);
    expect(getFoodsForModeAndLevel('mamak', 6).map((f) => f.key)).toContain('kuih-lapis');
    expect(getFoodsForModeAndLevel('mamak', 10).map((f) => f.key)).not.toContain('roti-tissue');
    expect(getFoodsForModeAndLevel('mamak', 11).map((f) => f.key)).toContain('roti-tissue');
    expect(getFoodsForModeAndLevel('mamak', 15).map((f) => f.key)).not.toContain('char-kway-teow');
    expect(getFoodsForModeAndLevel('pasar-malam', 16).map((f) => f.key)).toEqual([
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
