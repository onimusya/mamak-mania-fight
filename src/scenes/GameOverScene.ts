import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import {
  FONT_FAMILY,
  formatTimeMMSS,
  type GameMode,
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
      pasarMalamUnlocked: this.summary.pasarMalamUnlocked,
    });

    // Mode-matching background + warm dark espresso scrim
    const bgKey = this.summary.mode === 'pasar-malam' ? 'bg-pasar-malam' : 'bg-mamak-day';
    this.add.image(0, 0, bgKey).setOrigin(0, 0);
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
    const showUnlockBanner = this.summary.newlyUnlockedPasarMalam;
    const panelX = 86;
    const panelY = showUnlockBanner ? 14 : 20;
    const panelW = 308;
    const panelH = showUnlockBanner ? 242 : 228;

    createWoodPanel(this, panelX, panelY, panelW, panelH, {
      fillColor: PALETTE.parchment,
      rivets: true,
    }).setDepth(10);

    // Header wooden ribbon
    createWoodPanel(this, panelX + 24, panelY + 10, panelW - 48, 30, {
      fillColor: PALETTE.woodDark,
      rivets: true,
    }).setDepth(11);

    this.add
      .text(NATIVE_WIDTH / 2, panelY + 25, 'GAME OVER', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: PALETTE.hex.chiliRed,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(12);

    // Active Mode label under header
    const modeTitle = this.summary.mode === 'pasar-malam' ? 'PASAR MALAM' : 'MAMAK STALL';
    this.add
      .text(NATIVE_WIDTH / 2, panelY + 49, modeTitle, {
        fontFamily: FONT_FAMILY,
        fontSize: '7px',
        color: this.summary.mode === 'pasar-malam' ? '#3B3175' : PALETTE.hex.woodMid,
      })
      .setOrigin(0.5)
      .setDepth(12);

    // Recessed parchment stats ledger
    const ledgerY = panelY + 58;
    const ledgerH = 88;
    const ledgerG = this.add.graphics().setDepth(11);
    ledgerG.fillStyle(PALETTE.parchmentShade, 1);
    ledgerG.fillRect(panelX + 18, ledgerY, panelW - 36, ledgerH);
    ledgerG.lineStyle(1, PALETTE.woodMid, 0.75);
    ledgerG.strokeRect(panelX + 18, ledgerY, panelW - 36, ledgerH);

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
      const rowY = ledgerY + 13 + idx * 20;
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
      const badgeContainer = this.add.container(panelX + panelW - 14, panelY + 40).setDepth(15);
      const badgeG = this.add.graphics();
      drawStarburstBadge(badgeG, 0, 0, 16, PALETTE.goldAccent, PALETTE.woodOutline, PALETTE.chiliRed);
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

    if (showUnlockBanner) {
      // Pandan-green Pasar Malam unlock badge + quick TRY PASAR MALAM! button
      createWoodPanel(this, panelX + 20, panelY + 152, panelW - 40, 22, {
        fillColor: PALETTE.pandanGreen,
      }).setDepth(11);

      this.add
        .text(NATIVE_WIDTH / 2, panelY + 163, 'PASAR MALAM UNLOCKED!', {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color: PALETTE.hex.goldAccent,
          stroke: PALETTE.hex.woodOutline,
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(12);

      createWoodButton(this, {
        x: NATIVE_WIDTH / 2,
        y: panelY + 190,
        width: 192,
        height: 24,
        label: 'TRY PASAR MALAM!',
        fontSize: 7,
        variant: 'pasar',
        depth: 12,
        onClick: () => this.startMode('pasar-malam'),
      });

      createWoodButton(this, {
        x: NATIVE_WIDTH / 2 - 62,
        y: panelY + 220,
        width: 120,
        height: 24,
        label: 'PLAY AGAIN',
        fontSize: 7,
        variant: 'pandan',
        depth: 12,
        onClick: () => this.startMode(this.summary.mode),
      });

      createWoodButton(this, {
        x: NATIVE_WIDTH / 2 + 66,
        y: panelY + 220,
        width: 96,
        height: 24,
        label: 'TITLE',
        fontSize: 7,
        variant: 'wood',
        depth: 12,
        onClick: () => this.goToTitle(),
      });
    } else {
      // Standard action buttons: PLAY AGAIN & TITLE
      createWoodButton(this, {
        x: NATIVE_WIDTH / 2 - 58,
        y: panelY + 186,
        width: 126,
        height: 32,
        label: 'PLAY AGAIN',
        fontSize: 8,
        variant: 'pandan',
        depth: 12,
        onClick: () => this.startMode(this.summary.mode),
      });

      createWoodButton(this, {
        x: NATIVE_WIDTH / 2 + 66,
        y: panelY + 186,
        width: 100,
        height: 32,
        label: 'TITLE',
        fontSize: 8,
        variant: 'wood',
        depth: 12,
        onClick: () => this.goToTitle(),
      });
    }

    // Keyboard shortcuts
    this.input.keyboard?.on('keydown-ENTER', () => this.startMode(this.summary.mode));
    this.input.keyboard?.on('keydown-SPACE', () => this.startMode(this.summary.mode));
    this.input.keyboard?.on('keydown-ESC', () => this.goToTitle());
  }

  private startMode(mode: GameMode): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioSystem.unlock();
    this.scene.start('GameScene', { mode });
  }

  private goToTitle(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioSystem.unlock();
    this.scene.start('TitleScene');
  }
}
