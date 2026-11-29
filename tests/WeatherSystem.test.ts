import { describe, expect, it } from 'vitest';
import {
  RAIN_DURATION_MS,
  RAIN_FIRST_AT_MS,
  RAIN_INTERVAL_MS,
  RAIN_SCORE_FACTOR,
  RAIN_WIND_ACCEL_X,
  WeatherSystem,
} from '../src/systems/WeatherSystem';

describe('WeatherSystem (Hujan Lebat)', () => {
  it('remains clear before 28s and triggers a 9s rainstorm at 28s with +50% score factor', () => {
    const weather = new WeatherSystem();

    expect(weather.isRaining()).toBe(false);
    expect(weather.getWindAccelX()).toBe(0);
    expect(weather.getScoreFactor()).toBe(1.0);
    expect(weather.getRemainingSeconds()).toBe(0);

    const before = weather.update(1000, RAIN_FIRST_AT_MS - 500);
    expect(before.started).toBe(false);
    expect(weather.isRaining()).toBe(false);

    const start = weather.update(500, RAIN_FIRST_AT_MS);
    expect(start.started).toBe(true);
    expect(start.ended).toBe(false);
    expect(weather.isRaining()).toBe(true);
    expect(weather.getWindAccelX()).toBe(RAIN_WIND_ACCEL_X);
    expect(weather.getScoreFactor()).toBe(RAIN_SCORE_FACTOR);
    expect(weather.getRemainingSeconds()).toBeCloseTo(RAIN_DURATION_MS / 1000, 5);
  });

  it('ends after 9s, schedules next storm after 34s, and alternates wind direction', () => {
    const weather = new WeatherSystem();

    // Storm 1 starts at 28s (+68 wind)
    weather.update(100, RAIN_FIRST_AT_MS);
    expect(weather.getWindAccelX()).toBe(RAIN_WIND_ACCEL_X);

    // Mid-storm (4s elapsed)
    const mid = weather.update(4000, RAIN_FIRST_AT_MS + 4000);
    expect(mid.ended).toBe(false);
    expect(weather.getRemainingSeconds()).toBeCloseTo(5, 5);

    // Storm 1 ends at 28s + 9s = 37s
    const end1 = weather.update(5000, RAIN_FIRST_AT_MS + RAIN_DURATION_MS);
    expect(end1.ended).toBe(true);
    expect(weather.isRaining()).toBe(false);
    expect(weather.getWindAccelX()).toBe(0);
    expect(weather.getScoreFactor()).toBe(1.0);

    // Quiet until 37s + 34s = 71s
    const storm2StartAt = RAIN_FIRST_AT_MS + RAIN_DURATION_MS + RAIN_INTERVAL_MS;
    const quiet = weather.update(1000, storm2StartAt - 100);
    expect(quiet.started).toBe(false);
    expect(weather.isRaining()).toBe(false);

    // Storm 2 starts with reversed wind (-68)
    const start2 = weather.update(100, storm2StartAt);
    expect(start2.started).toBe(true);
    expect(weather.isRaining()).toBe(true);
    expect(weather.getWindAccelX()).toBe(-RAIN_WIND_ACCEL_X);
    expect(weather.getScoreFactor()).toBe(RAIN_SCORE_FACTOR);
  });

  it('resets back to initial clear state cleanly', () => {
    const weather = new WeatherSystem();
    weather.update(100, RAIN_FIRST_AT_MS);
    expect(weather.isRaining()).toBe(true);

    weather.reset();
    expect(weather.isRaining()).toBe(false);
    expect(weather.getWindAccelX()).toBe(0);
    expect(weather.getScoreFactor()).toBe(1.0);
    expect(weather.getRemainingSeconds()).toBe(0);
  });
});
