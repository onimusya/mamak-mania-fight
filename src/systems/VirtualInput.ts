const JOYSTICK_DEADZONE = 0.12;

/**
 * Lightweight bridge between the Mobile Portrait HTML Controller Deck
 * (Directional Joystick + DASH button) and Phaser's GameScene.
 */
export class VirtualInput {
  private axisX = 0;
  private dashQueued = false;

  setAxisX(raw: number): void {
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      this.axisX = 0;
      return;
    }
    const clamped = Math.max(-1, Math.min(1, raw));
    if (Math.abs(clamped) < JOYSTICK_DEADZONE) {
      this.axisX = 0;
      return;
    }
    this.axisX = clamped;
  }

  getAxisX(): number {
    return this.axisX;
  }

  triggerDash(): void {
    this.dashQueued = true;
  }

  consumeDash(): boolean {
    if (!this.dashQueued) {
      return false;
    }
    this.dashQueued = false;
    return true;
  }

  reset(): void {
    this.axisX = 0;
    this.dashQueued = false;
  }
}

export function isPortraitDeckVisible(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(orientation: portrait) and (max-width: 900px)').matches;
}

export const virtualInput = new VirtualInput();
