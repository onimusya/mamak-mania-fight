import Phaser from 'phaser';
import { FONT_FAMILY, PALETTE } from '../types/game';

export interface WoodPanelOptions {
  fillColor?: number;
  frameColor?: number;
  highlightColor?: number;
  shadowColor?: number;
  outlineColor?: number;
  rivets?: boolean;
  alpha?: number;
}

export type WoodButtonVariant = 'pandan' | 'wood' | 'gold';

export interface WoodButtonConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  fontSize?: number;
  variant?: WoodButtonVariant;
  onClick: () => void;
  depth?: number;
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

  // Outer dark espresso outline (2px)
  g.fillStyle(outline, alpha);
  g.fillRect(rx, ry, rw, rh);

  // Carved teakwood frame
  g.fillStyle(frame, alpha);
  g.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);

  // Top & left bevel highlight (1px)
  g.fillStyle(highlight, alpha);
  g.fillRect(rx + 2, ry + 2, rw - 4, 1);
  g.fillRect(rx + 2, ry + 2, 1, rh - 4);

  // Bottom & right bevel shadow (1px)
  g.fillStyle(shadow, alpha);
  g.fillRect(rx + 2, ry + rh - 3, rw - 4, 1);
  g.fillRect(rx + rw - 3, ry + 2, 1, rh - 4);

  // Inner dark border (1px) + interior fill
  if (rw > 10 && rh > 10) {
    g.fillStyle(outline, alpha);
    g.fillRect(rx + 5, ry + 5, rw - 10, rh - 10);

    g.fillStyle(fill, alpha);
    g.fillRect(rx + 6, ry + 6, rw - 12, rh - 12);
  }

  // Optional corner brass rivets
  if (options.rivets && rw >= 24 && rh >= 20) {
    g.fillStyle(PALETTE.goldAccent, alpha);
    g.fillRect(rx + 3, ry + 3, 2, 2);
    g.fillRect(rx + rw - 5, ry + 3, 2, 2);
    g.fillRect(rx + 3, ry + rh - 5, 2, 2);
    g.fillRect(rx + rw - 5, ry + rh - 5, 2, 2);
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
  });

  container.on('pointerout', () => {
    hovered = false;
    pressed = false;
    redraw();
  });

  container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
    if (!enabled) return;
    pointer.event?.stopPropagation?.();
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
