import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import { storageSystem } from '../systems/StorageSystem';
import { FONT_FAMILY, NATIVE_HEIGHT, NATIVE_WIDTH, PALETTE, setDebugState } from '../types/game';
import {
  createWoodButton,
  createWoodPanel,
  drawPixelLeafCluster,
  drawWoodChain,
  type WoodButtonHandle,
} from '../ui/WoodPanel';

export class TitleScene extends Phaser.Scene {
  private started = false;
  private muteButton!: WoodButtonHandle;

  constructor() {
    super('TitleScene');
  }

  create(): void {
    this.started = false;
    audioSystem.stopBgm();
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
      paused: false,
      bossState: 'idle',
      muted: audioSystem.isMuted(),
    });

    // Background
    this.add.image(0, 0, 'bg-mamak-day').setOrigin(0, 0);

    // Subtle atmospheric vignette so signboard pops cleanly
    const overlay = this.add.graphics();
    overlay.fillStyle(PALETTE.woodOutline, 0.22);
    overlay.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    // Warm golden glow behind the carved-wood signboard
    const glow = this.add.graphics().setDepth(7);
    glow.fillStyle(PALETTE.goldAccent, 0.14);
    glow.fillRoundedRect(102, 12, 276, 100, 12);
    glow.fillStyle(PALETTE.goldAccent, 0.1);
    glow.fillRoundedRect(96, 8, 288, 108, 16);

    // Hanging wooden chains from top edge to signboard
    const decor = this.add.graphics().setDepth(9);
    drawWoodChain(decor, 154, 0, 22);
    drawWoodChain(decor, 326, 0, 22);

    // Subtle pixel tropical leaf accents peeking from upper signboard corners
    drawPixelLeafCluster(decor, 118, 26, false);
    drawPixelLeafCluster(decor, 362, 26, true);

    // Animated Customer preview in the foreground
    const customer = this.add.sprite(78, 206, 'customer', 0).setDepth(4);
    this.tweens.add({
      targets: customer,
      y: 204,
      duration: 550,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Decorative food icons cleanly flanking the signboard
    const leftFood = this.add.image(50, 68, 'roti-canai').setDepth(6);
    const rightFood = this.add.image(430, 68, 'teh-tarik').setDepth(6);
    this.tweens.add({
      targets: [leftFood, rightFood],
      y: 62,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Stacked two-line Stardew carved-wood signboard ("MAMAK" / "MANIA")
    createWoodPanel(this, 114, 18, 252, 88, {
      fillColor: PALETTE.woodMid,
      innerTrimColor: PALETTE.woodDark,
      woodPlanks: true,
      rivets: true,
    }).setDepth(10);

    this.add
      .text(NATIVE_WIDTH / 2, 43, 'MAMAK', {
        fontFamily: FONT_FAMILY,
        fontSize: '22px',
        color: '#FFE8A3',
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.add
      .text(NATIVE_WIDTH / 2, 71, 'MANIA', {
        fontFamily: FONT_FAMILY,
        fontSize: '22px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.add
      .text(NATIVE_WIDTH / 2, 94, '16-BIT MALAYSIAN ARCADE', {
        fontFamily: FONT_FAMILY,
        fontSize: '6px',
        color: PALETTE.hex.parchment,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Compact top-right Audio Mute/Unmute wood button
    this.muteButton = createWoodButton(this, {
      x: 440,
      y: 18,
      width: 68,
      height: 22,
      label: audioSystem.isMuted() ? 'MUTED' : 'SFX ON',
      fontSize: 7,
      variant: 'wood',
      depth: 14,
      silent: true,
      onClick: () => {
        const muted = audioSystem.toggleMute();
        this.muteButton.setLabel(muted ? 'MUTED' : 'SFX ON');
        setDebugState({ muted });
      },
    });

    // Best Score parchment plaque
    createWoodPanel(this, 152, 114, 176, 26, {
      fillColor: PALETTE.parchment,
      rivets: false,
    }).setDepth(10);

    this.add
      .text(NATIVE_WIDTH / 2, 127, `BEST SCORE: ${bestScore}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Primary PLAY button
    createWoodButton(this, {
      x: NATIVE_WIDTH / 2,
      y: 172,
      width: 148,
      height: 36,
      label: 'PLAY',
      fontSize: 13,
      variant: 'pandan',
      depth: 12,
      onClick: () => this.startGame(),
    });

    // Compact controls hint strip at the bottom
    createWoodPanel(this, 24, 234, 432, 26, {
      fillColor: PALETTE.woodDark,
      alpha: 0.94,
    }).setDepth(10);

    this.add
      .text(NATIVE_WIDTH / 2, 247, 'A/D OR ARROWS: MOVE  |  SPACE/SHIFT: DASH  |  P: PAUSE', {
        fontFamily: FONT_FAMILY,
        fontSize: '6px',
        color: PALETTE.hex.parchment,
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Unlock audio on any user gesture
    this.input.once('pointerdown', () => audioSystem.unlock());
    this.input.keyboard?.once('keydown', () => audioSystem.unlock());

    // Keyboard shortcuts to start
    this.input.keyboard?.on('keydown-ENTER', () => this.startGame());
    this.input.keyboard?.on('keydown-SPACE', () => this.startGame());
  }

  private startGame(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    audioSystem.unlock();
    this.scene.start('GameScene', { mode: 'mamak' });
  }
}
