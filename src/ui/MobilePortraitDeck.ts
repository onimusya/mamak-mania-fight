import { audioSystem } from '../systems/AudioSystem';
import { virtualInput } from '../systems/VirtualInput';
import { initKlccSkylineCanvas } from './KlccSkylineCanvas';

const MAX_KNOB_RADIUS_PX = 36;

/**
 * Binds pointer/touch interactions for the Mobile Portrait Malaysian Handheld Deck:
 * - Top: Live animated 16-bit KLCC (Petronas Twin Towers) skyline banner
 * - Left: Carved-wood Directional Joystick (#joy-base / #joy-knob)
 * - Right: Chunky Stardew DASH Arcade Button (#btn-dash)
 */
export function initMobilePortraitDeck(): void {
  if (typeof document === 'undefined') {
    return;
  }

  initKlccSkylineCanvas();

  const joyBase = document.getElementById('joy-base');
  const joyKnob = document.getElementById('joy-knob');
  const dashBtn = document.getElementById('btn-dash');

  if (joyBase && joyKnob) {
    let activePointerId: number | null = null;

    const updateStickFromClient = (clientX: number, clientY: number): void => {
      const rect = joyBase.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = clientX - centerX;
      const dy = clientY - centerY;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, MAX_KNOB_RADIUS_PX);
      const angle = Math.atan2(dy, dx);
      const knobX = dist > 0 ? Math.cos(angle) * clampedDist : 0;
      const knobY = dist > 0 ? Math.sin(angle) * clampedDist : 0;

      joyKnob.style.transform = `translate(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px)`;
      const normX = knobX / MAX_KNOB_RADIUS_PX;
      virtualInput.setAxisX(normX);
    };

    const releaseStick = (): void => {
      activePointerId = null;
      joyBase.classList.remove('active');
      joyKnob.style.transform = 'translate(0px, 0px)';
      virtualInput.setAxisX(0);
    };

    joyBase.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      audioSystem.unlock();
      activePointerId = e.pointerId;
      joyBase.classList.add('active');
      try {
        joyBase.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors in synthetic test events.
      }
      updateStickFromClient(e.clientX, e.clientY);
    });

    joyBase.addEventListener('pointermove', (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      e.preventDefault();
      updateStickFromClient(e.clientX, e.clientY);
    });

    joyBase.addEventListener('pointerup', (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      e.preventDefault();
      releaseStick();
    });

    joyBase.addEventListener('pointercancel', (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      releaseStick();
    });

    window.addEventListener('blur', releaseStick);
  }

  if (dashBtn) {
    dashBtn.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      audioSystem.unlock();
      dashBtn.classList.add('pressed');
      virtualInput.triggerDash();
    });

    const releaseDash = (): void => {
      dashBtn.classList.remove('pressed');
    };

    dashBtn.addEventListener('pointerup', releaseDash);
    dashBtn.addEventListener('pointercancel', releaseDash);
    dashBtn.addEventListener('pointerleave', releaseDash);
  }
}
