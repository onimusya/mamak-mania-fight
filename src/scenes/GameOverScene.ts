import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import {
  FONT_FAMILY,
  formatTimeMMSS,
  NATIVE_HEIGHT,
  NATIVE_WIDTH,
  PALETTE,
  type RunSummary,
  setDebugState,
} from '../types/game';
import {
  createWoodButton,
  createWoodPanel,
  drawStarburstBadge,
  type WoodButtonHandle,
} from '../ui/WoodPanel';

export class GameOverScene extends Phaser.Scene {
  private summary!: RunSummary;
  private transitioning = false;
  private muteButton!: WoodButtonHandle;

  constructor() {
    super('GameOverScene');
  }

  init(data?: Partial<RunSummary>): void {
    this.summary = {
      mode: data?.mode ?? 'mamak',
      score: data?.score ?? 0,
      bestScore: data?.bestScore ?? 0,
      isNewBest: data?.isNewBest ?? false,
      maxCombo: data?.maxCombo ?? 0,
      elapsedSeconds: data?.elapsedSeconds ?? 0,
      pasarMalamUnlocked: data?.pasarMalamUnlocked ?? false,
      newlyUnlockedPasarMalam: data?.newlyUnlockedPasarMalam ?? false,
    };
    this.transitioning = false;
  }

  create(): void {
    audioSystem.stopBgm();
    audioSystem.playGameOver();

    setDebugState({
      scene: 'GameOverScene',
      mode: this.summary.mode,
      score: this.summary.score,
      combo: 0,
      multiplier: 1,
      maxCombo: this.summary.maxCombo,
      lives: 0,
      elapsedSeconds: Number(this.summary.elapsedSeconds.toFixed(1)),
      activeItems: 0,
      paused: false,
      bossState: 'idle',
      muted: audioSystem.isMuted(),
    });

    // Background + warm dark espresso scrim
    this.add.image(0, 0, 'bg-mamak-day').setOrigin(0, 0);
    const scrim = this.add.graphics();
    scrim.fillStyle(PALETTE.woodOutline, 0.65);
    scrim.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    // Compact top-right Audio Mute/Unmute button
    this.muteButton = createWoodButton(this, {
      x: 440,
      y: 18,
      width: 68,
      height: 22,
      label: audioSystem.isMuted() ? 'MUTED' : 'SFX ON',
      fontSize: 7,
      variant: 'wood',
      depth: 20,
      silent: true,
      onClick: () => {
        const muted = audioSystem.toggleMute();
        this.muteButton.setLabel(muted ? 'MUTED' : 'SFX ON');
        setDebugState({ muted });
      },
    });

    // Centered Stardew carved-wood & parchment plaque
    const panelX = 96;
    const panelY = 24;
    const panelW = 288;
    const panelH = 222;

    createWoodPanel(this, panelX, panelY, panelW, panelH, {
      fillColor: PALETTE.parchment,
      rivets: true,
    }).setDepth(10);

    // Header wooden ribbon
    createWoodPanel(this, panelX + 24, panelY + 12, panelW - 48, 32, {
      fillColor: PALETTE.woodDark,
      rivets: true,
    }).setDepth(11);

    this.add
      .text(NATIVE_WIDTH / 2, panelY + 28, 'GAME OVER', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.hex.chiliRed,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(12);

    // Recessed parchment stats ledger
    const ledgerG = this.add.graphics().setDepth(11);
    ledgerG.fillStyle(PALETTE.parchmentShade, 1);
    ledgerG.fillRect(panelX + 18, panelY + 54, panelW - 36, 98);
    ledgerG.lineStyle(1, PALETTE.woodMid, 0.75);
    ledgerG.strokeRect(panelX + 18, panelY + 54, panelW - 36, 98);

    const rows: Array<{ label: string; value: string; accent?: string }> = [
      { label: 'SCORE', value: `${this.summary.score}` },
      {
        label: 'BEST SCORE',
        value: `${this.summary.bestScore}`,
        accent: this.summary.isNewBest ? PALETTE.hex.pandanGreen : undefined,
      },
      { label: 'MAX COMBO', value: `${this.summary.maxCombo}` },
      { label: 'TIME SURVIVED', value: formatTimeMMSS(this.summary.elapsedSeconds) },
    ];

    rows.forEach((row, idx) => {
      const rowY = panelY + 68 + idx * 22;
      this.add
        .text(panelX + 28, rowY, row.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '8px',
          color: PALETTE.hex.woodDark,
        })
        .setOrigin(0, 0.5)
        .setDepth(12);

      this.add
        .text(panelX + panelW - 28, rowY, row.value, {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          color: row.accent ?? PALETTE.hex.woodOutline,
        })
        .setOrigin(1, 0.5)
        .setDepth(12);
    });

    // Golden starburst badge if player achieved a NEW BEST score
    if (this.summary.isNewBest) {
      const badgeContainer = this.add.container(panelX + panelW - 14, panelY + 46).setDepth(15);
      const badgeG = this.add.graphics();
      drawStarburstBadge(badgeG, 0, 0, 16, PALETTE.goldAccent, PALETTE.woodOutline);
      const badgeTxt = this.add
        .text(0, 0, 'NEW!', {
          fontFamily: FONT_FAMILY,
          fontSize: '6px',
          color: PALETTE.hex.woodOutline,
        })
        .setOrigin(0.5);
      badgeContainer.add([badgeG, badgeTxt]);
      this.tweens.add({
        targets: badgeContainer,
        scale: 1.12,
        duration: 500,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Action buttons: PLAY AGAIN & TITLE
    createWoodButton(this, {
      x: NATIVE_WIDTH / 2 - 58,
      y: panelY + 184,
      width: 124,
      height: 32,
      label: 'PLAY AGAIN',
      fontSize: 8,
      variant: 'pandan',
      depth: 12,
      onClick: () => this.restartRun(),
    });

    createWoodButton(this, {
      x: NATIVE_WIDTH / 2 + 66,
      y: panelY + 184,
      width: 100,
      height: 32,
      label: 'TITLE',
      fontSize: 8,
      variant: 'wood',
      depth: 12,
      onClick: () => this.goToTitle(),
    });

    // Keyboard shortcuts
    this.input.keyboard?.on('keydown-ENTER', () => this.restartRun());
    this.input.keyboard?.on('keydown-SPACE', () => this.restartRun());
    this.input.keyboard?.on('keydown-ESC', () => this.goToTitle());
  }

  private restartRun(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioSystem.unlock();
    this.scene.start('GameScene', { mode: this.summary.mode });
  }

  private goToTitle(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioSystem.unlock();
    this.scene.start('TitleScene');
  }
}
