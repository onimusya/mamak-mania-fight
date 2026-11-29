import { isPortraitDeckVisible } from '../systems/VirtualInput';

const W = 240;
const H = 140;

interface Star {
  x: number;
  y: number;
  phase: number;
  speed: number;
}

interface Cloud {
  x: number;
  y: number;
  w: number;
  speed: number;
}

interface WindowLight {
  x: number;
  y: number;
  phase: number;
  warm: boolean;
}

/**
 * Renders a live, animated 16-bit pixel-art Kuala Lumpur / KLCC (Petronas Twin Towers)
 * twilight skyline with Menara KL, glowing Skybridge, twinkling windows, pulsing spire
 * beacons, drifting sunset clouds, and festive Mamak fairy string lights for mobile portrait.
 */
export function initKlccSkylineCanvas(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return;
  }
  const canvas = document.getElementById('klcc-banner-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  canvas.width = W;
  canvas.height = H;
  ctx.imageSmoothingEnabled = false;

  // Deterministic stars
  const stars: Star[] = [
    { x: 18, y: 18, phase: 0.2, speed: 2.1 },
    { x: 42, y: 12, phase: 1.4, speed: 1.7 },
    { x: 66, y: 24, phase: 2.8, speed: 2.4 },
    { x: 92, y: 14, phase: 0.9, speed: 1.9 },
    { x: 148, y: 15, phase: 3.1, speed: 2.2 },
    { x: 174, y: 22, phase: 1.8, speed: 1.6 },
    { x: 198, y: 12, phase: 4.0, speed: 2.5 },
    { x: 222, y: 20, phase: 0.5, speed: 1.8 },
    { x: 30, y: 34, phase: 2.2, speed: 2.0 },
    { x: 210, y: 36, phase: 3.7, speed: 2.3 },
    { x: 160, y: 34, phase: 1.1, speed: 1.5 },
  ];

  // Drifting warm twilight clouds
  const clouds: Cloud[] = [
    { x: 14, y: 38, w: 34, speed: 4.5 },
    { x: 136, y: 30, w: 40, speed: 3.4 },
    { x: 192, y: 46, w: 30, speed: 5.2 },
  ];

  // Precompute KLCC tower window pixels for subtle twinkling
  const klccWindows: WindowLight[] = [];
  const towerCenters = [104, 136];
  for (const cx of towerCenters) {
    // Lower wide tier (y: 86..126)
    for (let y = 88; y <= 122; y += 5) {
      for (let ox = -7; ox <= 5; ox += 4) {
        klccWindows.push({
          x: cx + ox,
          y,
          phase: (cx * 0.17 + y * 0.31 + ox * 0.7) % 6.28,
          warm: (y + ox) % 3 === 0,
        });
      }
    }
    // Mid tier (y: 60..84)
    for (let y = 62; y <= 82; y += 5) {
      for (let ox = -5; ox <= 3; ox += 4) {
        klccWindows.push({
          x: cx + ox,
          y,
          phase: (cx * 0.23 + y * 0.41 + ox * 0.9) % 6.28,
          warm: (y + cx) % 2 === 0,
        });
      }
    }
    // Upper tier (y: 44..56)
    for (let y = 46; y <= 54; y += 4) {
      for (let ox = -3; ox <= 1; ox += 4) {
        klccWindows.push({
          x: cx + ox,
          y,
          phase: (cx * 0.3 + y * 0.5) % 6.28,
          warm: true,
        });
      }
    }
  }

  // City skyline silhouette buildings
  const buildings = [
    { x: 0, w: 22, h: 36 },
    { x: 20, w: 18, h: 48 },
    { x: 36, w: 24, h: 32 },
    { x: 58, w: 16, h: 44 },
    { x: 72, w: 20, h: 30 },
    { x: 150, w: 20, h: 40 },
    { x: 168, w: 22, h: 52 },
    { x: 188, w: 18, h: 34 },
    { x: 204, w: 20, h: 46 },
    { x: 222, w: 20, h: 36 },
  ];

  const px = (x: number, y: number, w: number, h: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  const drawTower = (cx: number, t: number): void => {
    // Spire & pinnacle
    px(cx - 1, 20, 2, 16, '#dbe9ff');
    px(cx - 2, 34, 4, 4, '#9bb6dc');
    px(cx - 3, 38, 6, 5, '#7c9bc8');
    // Upper tier
    px(cx - 5, 43, 10, 15, '#6280ad');
    px(cx - 4, 43, 3, 15, '#9ab8e3'); // highlight
    // Mid tier
    px(cx - 7, 58, 14, 26, '#506c96');
    px(cx - 6, 58, 4, 26, '#88a8d6');
    // Base wide tier
    px(cx - 9, 84, 18, 44, '#3e577d');
    px(cx - 8, 84, 5, 44, '#7292bf');

    // Horizontal steel bands (signature Petronas rings)
    for (let y = 46; y <= 122; y += 8) {
      const halfW = y < 58 ? 5 : y < 84 ? 7 : 9;
      px(cx - halfW, y, halfW * 2, 1, '#263854');
    }

    // Pulsing red aviation beacon at spire tip
    const beaconOn = Math.sin(t * 4.2 + cx * 0.1) > -0.1;
    if (beaconOn) {
      px(cx - 2, 18, 4, 4, 'rgba(255, 72, 56, 0.45)');
      px(cx - 1, 19, 2, 2, '#ff3b30');
    } else {
      px(cx - 1, 19, 2, 2, '#7d1b16');
    }
  };

  let lastTime = performance.now();

  const render = (now: number): void => {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    if (isPortraitDeckVisible()) {
      const t = now / 1000;

      // 1. Warm Kuala Lumpur Sunset -> Twilight Indigo stepped pixel sky
      const skyBands = [
        { y: 0, h: 24, c: '#161433' },
        { y: 24, h: 22, c: '#251e4d' },
        { y: 46, h: 20, c: '#472a5c' },
        { y: 66, h: 18, c: '#7d3a59' },
        { y: 84, h: 18, c: '#c45849' },
        { y: 102, h: 18, c: '#ed8a45' },
        { y: 120, h: 20, c: '#f7bc5c' },
      ];
      for (const b of skyBands) {
        px(0, b.y, W, b.h, b.c);
      }

      // 2. Crescent pixel moon (top-right)
      px(206, 18, 10, 10, '#fff3b8');
      px(209, 17, 9, 9, '#161433');

      // 3. Twinkling stars
      for (const s of stars) {
        const bright = Math.sin(t * s.speed + s.phase);
        if (bright > 0.25) {
          px(s.x, s.y, 2, 2, '#fff8d6');
        } else if (bright > -0.4) {
          px(s.x, s.y, 1, 1, '#c8d6ff');
        }
      }

      // 4. Drifting warm sunset clouds
      for (const c of clouds) {
        c.x += c.speed * dt;
        if (c.x > W + 12) {
          c.x = -c.w - 10;
        }
        px(c.x, c.y, c.w, 5, '#633763');
        px(c.x + 4, c.y - 3, c.w - 10, 4, '#8f4868');
        px(c.x + 2, c.y + 4, c.w - 4, 2, '#c96b59');
      }

      // 5. Distant KL Tower (Menara KL) on left-midground (x = 54)
      px(53, 30, 2, 16, '#9fb6db'); // antenna
      px(48, 46, 12, 6, '#3b4a70'); // observation pod
      px(49, 47, 10, 2, '#ffd97d'); // pod glowing ring
      px(50, 52, 8, 4, '#2d3959');
      px(52, 56, 4, 62, '#28314f'); // shaft
      const klBeacon = Math.sin(t * 3.5 + 1.1) > 0;
      px(53, 29, 2, 2, klBeacon ? '#ff4d4d' : '#7d1b16');

      // 6. Background KL City Silhouette
      for (const b of buildings) {
        px(b.x, H - b.h - 10, b.w, b.h + 10, '#1e1c36');
        px(b.x + 1, H - b.h - 10, 2, b.h, '#2e2b52');
        // Tiny warm city windows
        for (let wy = H - b.h - 6; wy < H - 14; wy += 6) {
          for (let wx = b.x + 4; wx < b.x + b.w - 4; wx += 5) {
            if ((wx * 7 + wy * 13) % 5 !== 0) {
              px(wx, wy, 2, 2, (wx + wy) % 4 === 0 ? '#ffe066' : '#f4a241');
            }
          }
        }
      }

      // 7. Iconic Petronas Twin Towers (KLCC) centered at x=104 & x=136
      drawTower(104, t);
      drawTower(136, t);

      // Glowing Skybridge connecting both towers (y = 75..79)
      px(111, 75, 18, 4, '#d6e6ff');
      px(112, 76, 16, 2, '#fff8d6');
      // Diagonal Skybridge support legs
      px(113, 79, 2, 7, '#7c9bc8');
      px(115, 84, 2, 5, '#7c9bc8');
      px(125, 79, 2, 7, '#7c9bc8');
      px(123, 84, 2, 5, '#7c9bc8');

      // Twinkling KLCC tower lights
      for (const w of klccWindows) {
        const pulse = Math.sin(t * 1.8 + w.phase);
        if (pulse > -0.35) {
          px(w.x, w.y, 2, 2, w.warm ? '#ffe680' : '#d6f0ff');
        }
      }

      // 8. KLCC Park lush dark-emerald trees along bottom horizon
      px(0, H - 12, W, 12, '#1c3326');
      for (let tx = 4; tx < W; tx += 16) {
        px(tx, H - 16, 10, 6, '#264d36');
        px(tx + 2, H - 18, 6, 4, '#366b48');
      }

      // 9. Festive Malaysian Mamak / Pasar Malam Fairy String Lights draped at top!
      for (let sx = 0; sx < W; sx += 2) {
        const sag = Math.round(Math.sin((sx / W) * Math.PI) * 8) + 4;
        px(sx, sag, 2, 1, '#2b1810');
      }
      for (let bx = 10; bx < W; bx += 22) {
        const sag = Math.round(Math.sin((bx / W) * Math.PI) * 8) + 5;
        const glow = 0.65 + 0.35 * Math.sin(t * 3.0 + bx * 0.25);
        ctx.fillStyle = `rgba(255, 224, 102, ${(glow * 0.45).toFixed(2)})`;
        ctx.fillRect(bx - 3, sag - 1, 8, 8);
        px(bx, sag, 3, 4, '#ffe885');
        px(bx + 1, sag + 1, 1, 2, '#ffffff');
      }

      // 10. Subtle carved-wood "KUALA LUMPUR" / Malaysian Batik accent bar at very bottom
      px(0, H - 3, W, 3, '#5c321c');
      for (let gx = 4; gx < W; gx += 12) {
        px(gx, H - 2, 4, 1, '#f4b41b');
      }
    }

    window.requestAnimationFrame(render);
  };

  window.requestAnimationFrame(render);
}
