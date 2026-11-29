import { describe, expect, it } from 'vitest';
import { VirtualInput } from '../src/systems/VirtualInput';

describe('VirtualInput', () => {
  it('applies deadzone and clamps horizontal joystick axis to [-1, 1]', () => {
    const input = new VirtualInput();
    expect(input.getAxisX()).toBe(0);

    input.setAxisX(0.08);
    expect(input.getAxisX()).toBe(0);

    input.setAxisX(-0.11);
    expect(input.getAxisX()).toBe(0);

    input.setAxisX(0.5);
    expect(input.getAxisX()).toBe(0.5);

    input.setAxisX(2.5);
    expect(input.getAxisX()).toBe(1);

    input.setAxisX(-3.2);
    expect(input.getAxisX()).toBe(-1);

    input.setAxisX(Number.NaN);
    expect(input.getAxisX()).toBe(0);
  });

  it('queues and consumes dash presses cleanly', () => {
    const input = new VirtualInput();
    expect(input.consumeDash()).toBe(false);

    input.triggerDash();
    expect(input.consumeDash()).toBe(true);
    expect(input.consumeDash()).toBe(false);
  });

  it('resets axis and dash state cleanly', () => {
    const input = new VirtualInput();
    input.setAxisX(-0.9);
    input.triggerDash();
    input.reset();
    expect(input.getAxisX()).toBe(0);
    expect(input.consumeDash()).toBe(false);
  });
});
