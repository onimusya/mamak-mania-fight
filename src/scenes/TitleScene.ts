import Phaser from 'phaser';
import { storageSystem } from '../systems/StorageSystem';
import { FONT_FAMILY, NATIVE_HEIGHT, NATIVE_WIDTH, PALETTE, setDebugState } from '../types/game';
import { createWoodButton, createWoodPanel } from '../ui/WoodPanel';

export class TitleScene extends Phaser.Scene {
  private started = false;

  constructor() {
    super('TitleScene');
  }

  create(): void {
    this.started = false;
    const bestScore = storageSystem.getBestScore('mamak');

    setDebugState({
      scene: 'TitleScene',
      mode: 'mamak',
      score: 0,
      combo: 0,
      multiplier: 1,
      maxCombo: 0,
      lives: 3,
      elapsedSeconds: 0,
      playerX: 240,
      dashReady: true,
      activeItems: 0,
    });

    // Background
    this.add.image(0, 0, 'bg-mamak-day').setOrigin(0, 0);

    // Subtle atmospheric vignette so signboard pops cleanly
    const overlay = this.add.graphics();
    overlay.fillStyle(PALETTE.woodOutline, 0.25);
    overlay.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    // Animated Customer preview in the foreground
    const customer = this.add.sprite(84, 212, 'customer', 0).setDepth(2);
    this.tweens.add({
      targets: customer,
      y: 210,
      duration: 550,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Decorative food icons cleanly flanking the signboard without overlapping border
    const leftFood = this.add.image(44, 64, 'roti-canai').setDepth(4);
    const rightFood = this.add.image(436, 64, 'teh-tarik').setDepth(4);
    this.tweens.add({
      targets: [leftFood, rightFood],
      y: 58,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Stardew-inspired carved-wood signboard
    createWoodPanel(this, 88, 28, 304, 72, {
      fillColor: PALETTE.woodDark,
      rivets: true,
    }).setDepth(10);

    this.add
      .text(NATIVE_WIDTH / 2, 54, 'MAMAK MANIA', {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.add
      .text(NATIVE_WIDTH / 2, 81, '16-BIT MALAYSIAN ARCADE', {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.parchment,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Best Score parchment plaque
    createWoodPanel(this, 152, 110, 176, 30, {
      fillColor: PALETTE.parchment,
      rivets: false,
    }).setDepth(10);

    this.add
      .text(NATIVE_WIDTH / 2, 125, `BEST SCORE: ${bestScore}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Primary PLAY button
    createWoodButton(this, {
      x: NATIVE_WIDTH / 2,
      y: 170,
      width: 148,
      height: 36,
      label: 'PLAY',
      fontSize: 13,
      variant: 'pandan',
      depth: 12,
      onClick: () => this.startGame(),
    });

    // Compact controls hint strip at the bottom
    createWoodPanel(this, 36, 232, 408, 28, {
      fillColor: PALETTE.woodDark,
      alpha: 0.92,
    }).setDepth(10);

    this.add
      .text(NATIVE_WIDTH / 2, 246, 'A/D OR ARROWS: MOVE  |  SPACE/SHIFT: DASH  |  DRAG', {
        fontFamily: FONT_FAMILY,
        fontSize: '7px',
        color: PALETTE.hex.parchment,
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Keyboard shortcuts to start
    this.input.keyboard?.on('keydown-ENTER', () => this.startGame());
    this.input.keyboard?.on('keydown-SPACE', () => this.startGame());
  }

  private startGame(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    this.scene.start('GameScene', { mode: 'mamak' });
  }
}
