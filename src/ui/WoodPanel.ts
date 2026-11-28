import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import { FONT_FAMILY, PALETTE } from '../types/game';

export interface WoodPanelOptions {
  fillColor?: number;
  frameColor?: number;
  highlightColor?: number;
  shadowColor?: number;
  outlineColor?: number;
  innerTrimColor?: number;
  rivets?: boolean;
  woodPlanks?: boolean;
  alpha?: number;
}

export type WoodButtonVariant = 'pandan' | 'wood' | 'gold' | 'chili' | 'pasar' | 'locked';

export interface WoodButtonConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  fontSize?: number;
  variant?: WoodButtonVariant;
  onClick: () => void;
  onHover?: (hovered: boolean) => void;
  depth?: number;
  silent?: boolean;
}

export interface WoodButtonHandle {
  container: Phaser.GameObjects.Container;
  labelText: Phaser.GameObjects.Text;
  setLabel: (text: string) => void;
  setEnabled: (enabled: boolean) => void;
}

export function drawWoodRect(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  options: WoodPanelOptions = {},
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(width);
  const rh = Math.round(height);

  const outline = options.outlineColor ?? PALETTE.woodOutline;
  const frame = options.frameColor ?? PALETTE.woodMid;
  const highlight = options.highlightColor ?? PALETTE.woodLight;
  const shadow = options.shadowColor ?? PALETTE.woodDark;
  const fill = options.fillColor ?? PALETTE.parchment;
  const alpha = options.alpha ?? 1;

  // Compact buttons/plaques (<= 36px wide or <= 24px tall) use a clean thin bevel
  // so inner borders never cut across tiny labels like "SFX" or "II".
  const isCompact = rw <= 36 || rh <= 24;

  if (isCompact) {
    // 1px outer dark espresso border
    g.fillStyle(outline, alpha);
    g.fillRect(rx, ry, rw, rh);

    // 2px carved wood rim
    g.fillStyle(frame, alpha);
    g.fillRect(rx + 1, ry + 1, rw - 2, rh - 2);

    // Top & left highlight (1px)
    g.fillStyle(highlight, alpha);
    g.fillRect(rx + 1, ry + 1, rw - 2, 1);
    g.fillRect(rx + 1, ry + 1, 1, rh - 2);

    // Bottom & right shadow (1px)
    g.fillStyle(shadow, alpha);
    g.fillRect(rx + 1, ry + rh - 2, rw - 2, 1);
    g.fillRect(rx + rw - 2, ry + 1, 1, rh - 2);

    // Clean interior fill
    if (rw > 6 && rh > 6) {
      g.fillStyle(fill, alpha);
      g.fillRect(rx + 3, ry + 3, rw - 6, rh - 6);
    }
    return;
  }

  // Outer dark espresso border (2px)
  g.fillStyle(outline, alpha);
  g.fillRect(rx, ry, rw, rh);

  // 3px warm teakwood frame
  g.fillStyle(frame, alpha);
  g.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);

  // Top & left golden highlight (1px)
  g.fillStyle(highlight, alpha);
  g.fillRect(rx + 2, ry + 2, rw - 4, 1);
  g.fillRect(rx + 2, ry + 2, 1, rh - 4);

  // Bottom & right mahogany bevel shadow (1px)
  g.fillStyle(shadow, alpha);
  g.fillRect(rx + 2, ry + rh - 3, rw - 4, 1);
  g.fillRect(rx + rw - 3, ry + 2, 1, rh - 4);

  // Inner dark outline (1px) + recessed trim + interior fill
  if (rw > 12 && rh > 12) {
    g.fillStyle(outline, alpha);
    g.fillRect(rx + 5, ry + 5, rw - 10, rh - 10);

    const trimColor =
      options.innerTrimColor ??
      (fill === PALETTE.parchment ? PALETTE.parchmentShade : undefined);

    if (trimColor !== undefined && rw > 16 && rh > 16) {
      // Recessed 1px parchment inner trim
      g.fillStyle(trimColor, alpha);
      g.fillRect(rx + 6, ry + 6, rw - 12, rh - 12);

      g.fillStyle(fill, alpha);
      g.fillRect(rx + 7, ry + 7, rw - 14, rh - 14);
    } else {
      g.fillStyle(fill, alpha);
      g.fillRect(rx + 6, ry + 6, rw - 12, rh - 12);
    }

    // Optional horizontal wood plank grain for carved wooden signboards
    if (options.woodPlanks && rh >= 32) {
      const innerX = rx + 6;
      const innerW = rw - 12;
      const plankStep = Math.max(12, Math.floor((rh - 12) / 3));
      for (let py = ry + 6 + plankStep; py < ry + rh - 8; py += plankStep) {
        g.fillStyle(outline, alpha * 0.45);
        g.fillRect(innerX, py, innerW, 1);
        g.fillStyle(highlight, alpha * 0.25);
        g.fillRect(innerX, py + 1, innerW, 1);
      }
    }
  }

  // Brass corner rivets
  if (options.rivets && rw >= 24 && rh >= 20) {
    const rivetPositions: Array<[number, number]> = [
      [rx + 3, ry + 3],
      [rx + rw - 5, ry + 3],
      [rx + 3, ry + rh - 5],
      [rx + rw - 5, ry + rh - 5],
    ];
    for (const [px, py] of rivetPositions) {
      g.fillStyle(outline, alpha);
      g.fillRect(px, py, 2, 2);
      g.fillStyle(PALETTE.goldAccent, alpha);
      g.fillRect(px, py, 2, 1);
      g.fillRect(px, py, 1, 2);
    }
  }
}

export function createWoodPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  options: WoodPanelOptions = {},
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  drawWoodRect(g, x, y, width, height, options);
  return g;
}

/**
 * Draws a crisp multi-point pixel-art starburst badge (used for the Golden Combo Badge & NEW BEST).
 */
export function drawStarburstBadge(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  radius: number,
  fillColor: number = PALETTE.goldAccent,
  outlineColor: number = PALETTE.woodOutline,
  accentRingColor?: number,
): void {
  const spikes = 10;
  const innerR = radius * 0.68;
  const cx = Math.round(x);
  const cy = Math.round(y);

  const buildPoints = (outer: number, inner: number): Phaser.Types.Math.Vector2Like[] => {
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const angle = (Math.PI * i) / spikes - Math.PI / 2;
      pts.push({
        x: Math.round(cx + Math.cos(angle) * r),
        y: Math.round(cy + Math.sin(angle) * r),
      });
    }
    return pts;
  };

  // Dark espresso outer silhouette
  graphics.fillStyle(outlineColor, 1);
  graphics.fillPoints(
    buildPoints(radius + (accentRingColor !== undefined ? 2.5 : 1.5), innerR + (accentRingColor !== undefined ? 2.5 : 1.5)),
    true,
  );

  // Optional crisp accent ring (e.g. Chili Red ring around Gold starburst)
  if (accentRingColor !== undefined) {
    graphics.fillStyle(accentRingColor, 1);
    graphics.fillPoints(buildPoints(radius + 1.2, innerR + 1.2), true);
  }

  // Main starburst fill
  graphics.fillStyle(fillColor, 1);
  graphics.fillPoints(buildPoints(radius, innerR), true);

  // Inner warm highlight sheen
  graphics.fillStyle(0xfff1a8, 0.55);
  graphics.fillCircle(cx - Math.max(1, Math.floor(radius * 0.2)), cy - Math.max(1, Math.floor(radius * 0.2)), Math.max(2, Math.floor(radius * 0.35)));
}

/**
 * Draws a tiny crisp 9x9 pixel-art clock icon for the HUD timer.
 */
export function drawPixelClockIcon(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
): void {
  const cx = Math.round(x);
  const cy = Math.round(y);

  // Outer espresso rim
  g.fillStyle(PALETTE.woodOutline, 1);
  g.fillRect(cx - 4, cy - 3, 9, 7);
  g.fillRect(cx - 3, cy - 4, 7, 9);

  // Cream clock face
  g.fillStyle(PALETTE.parchment, 1);
  g.fillRect(cx - 3, cy - 2, 7, 5);
  g.fillRect(cx - 2, cy - 3, 5, 7);

  // Golden top crown
  g.fillStyle(PALETTE.goldAccent, 1);
  g.fillRect(cx - 1, cy - 5, 3, 1);

  // Clock hands (12 and 3)
  g.fillStyle(PALETTE.woodOutline, 1);
  g.fillRect(cx, cy - 2, 1, 3);
  g.fillRect(cx, cy, 3, 1);
}

/**
 * Draws hanging carved-wood/bronze chain links from topY down to bottomY.
 */
export function drawWoodChain(
  g: Phaser.GameObjects.Graphics,
  x: number,
  topY: number,
  bottomY: number,
): void {
  const cx = Math.round(x);
  for (let y = Math.round(topY); y < bottomY; y += 6) {
    // Chain link outline
    g.fillStyle(PALETTE.woodOutline, 1);
    g.fillRect(cx - 3, y, 6, 5);
    // Link highlight/body
    g.fillStyle(PALETTE.woodMid, 1);
    g.fillRect(cx - 2, y + 1, 4, 3);
    g.fillStyle(PALETTE.woodLight, 1);
    g.fillRect(cx - 2, y + 1, 2, 1);
    // Hollow center
    g.fillStyle(PALETTE.woodOutline, 1);
    g.fillRect(cx - 1, y + 2, 2, 1);
  }
}

/**
 * Draws pixel-art tropical leaf accents peeking from the upper corners of a signboard.
 */
export function drawPixelLeafCluster(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  flipX = false,
): void {
  const dir = flipX ? -1 : 1;
  const ox = Math.round(x);
  const oy = Math.round(y);

  const leafPixels: Array<[number, number, number, number, number]> = [
    // [dx, dy, w, h, color]
    [-10, -4, 14, 5, PALETTE.woodOutline],
    [-9, -3, 12, 3, PALETTE.pandanDark],
    [-7, -3, 8, 2, PALETTE.pandanGreen],
    [-5, -3, 4, 1, PALETTE.pandanLight],

    [-14, 2, 12, 5, PALETTE.woodOutline],
    [-13, 3, 10, 3, PALETTE.pandanDark],
    [-11, 3, 7, 2, PALETTE.pandanGreen],

    [-6, -9, 10, 5, PALETTE.woodOutline],
    [-5, -8, 8, 3, PALETTE.pandanGreen],
    [-4, -8, 5, 1, PALETTE.pandanLight],
  ];

  for (const [dx, dy, w, h, color] of leafPixels) {
    const px = dir === 1 ? ox + dx : ox - dx - w;
    g.fillStyle(color, 1);
    g.fillRect(px, oy + dy, w, h);
  }
}

const BUTTON_PALETTES: Record<
  WoodButtonVariant,
  { normal: number; hover: number; pressed: number; text: string }
> = {
  pandan: {
    normal: PALETTE.pandanGreen,
    hover: PALETTE.pandanLight,
    pressed: PALETTE.pandanDark,
    text: PALETTE.hex.parchment,
  },
  wood: {
    normal: PALETTE.woodMid,
    hover: PALETTE.woodLight,
    pressed: PALETTE.woodDark,
    text: PALETTE.hex.parchment,
  },
  gold: {
    normal: 0xd99b16,
    hover: PALETTE.goldAccent,
    pressed: 0xa8730b,
    text: PALETTE.hex.woodOutline,
  },
  chili: {
    normal: PALETTE.chiliRed,
    hover: 0xed5242,
    pressed: 0xa6261a,
    text: PALETTE.hex.parchment,
  },
  pasar: {
    normal: PALETTE.indigoMid,
    hover: PALETTE.indigoLight,
    pressed: PALETTE.indigoDark,
    text: PALETTE.hex.goldAccent,
  },
  locked: {
    normal: 0x4a3d38,
    hover: 0x574842,
    pressed: 0x3b302c,
    text: '#C8B8A6',
  },
};

export function createWoodButton(
  scene: Phaser.Scene,
  config: WoodButtonConfig,
): WoodButtonHandle {
  const variant = config.variant ?? 'wood';
  const colors = BUTTON_PALETTES[variant];
  const width = Math.round(config.width);
  const height = Math.round(config.height);
  const halfW = Math.floor(width / 2);
  const halfH = Math.floor(height / 2);

  const container = scene.add.container(Math.round(config.x), Math.round(config.y));
  if (config.depth !== undefined) {
    container.setDepth(config.depth);
  }

  const bg = scene.add.graphics();
  const labelText = scene.add
    .text(0, 0, config.label, {
      fontFamily: FONT_FAMILY,
      fontSize: `${config.fontSize ?? 10}px`,
      color: colors.text,
      stroke: PALETTE.hex.woodOutline,
      strokeThickness: variant === 'gold' ? 0 : 3,
      align: 'center',
    })
    .setOrigin(0.5);

  container.add([bg, labelText]);

  let enabled = true;
  let hovered = false;
  let pressed = false;

  const redraw = (): void => {
    bg.clear();
    const fillColor = !enabled
      ? PALETTE.woodDark
      : pressed
        ? colors.pressed
        : hovered
          ? colors.hover
          : colors.normal;

    const yOffset = pressed ? 1 : 0;
    drawWoodRect(bg, -halfW, -halfH + yOffset, width, height, {
      fillColor,
      rivets: width >= 64 && height >= 24,
      alpha: enabled ? 1 : 0.65,
    });
    labelText.setY(yOffset);
    labelText.setAlpha(enabled ? 1 : 0.65);
  };

  redraw();

  container.setSize(width, height);
  container.setInteractive({ useHandCursor: true });

  container.on('pointerover', () => {
    if (!enabled) return;
    hovered = true;
    redraw();
    config.onHover?.(true);
  });

  container.on('pointerout', () => {
    hovered = false;
    pressed = false;
    redraw();
    config.onHover?.(false);
  });

  container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
    if (!enabled) return;
    pointer.event?.stopPropagation?.();
    audioSystem.unlock();
    pressed = true;
    redraw();
  });

  container.on('pointerup', (pointer: Phaser.Input.Pointer) => {
    if (!enabled) return;
    pointer.event?.stopPropagation?.();
    const shouldFire = pressed;
    pressed = false;
    redraw();
    if (shouldFire) {
      if (!config.silent) {
        audioSystem.playButton();
      }
      config.onClick();
    }
  });

  return {
    container,
    labelText,
    setLabel: (text: string) => {
      labelText.setText(text);
    },
    setEnabled: (nextEnabled: boolean) => {
      enabled = nextEnabled;
      if (!enabled) {
        hovered = false;
        pressed = false;
      }
      redraw();
    },
  };
}
