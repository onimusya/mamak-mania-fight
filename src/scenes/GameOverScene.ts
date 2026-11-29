import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import { MAX_PLAYER_NAME_LENGTH, sanitizePlayerName } from '../systems/ProgressionSystem';
import { storageSystem } from '../systems/StorageSystem';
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

  // Top-5 player name entry state (up to 8 chars, saved in localStorage)
  private qualifiesForTop5 = false;
  private leaderboardSaved = false;
  private playerName = 'PLAYER';
  private pickerContainer?: Phaser.GameObjects.Container;
  private pickerRect = { x: 94, y: 140, w: 292, h: 48 };
  private nameBoxGfx?: Phaser.GameObjects.Graphics;
  private nameText?: Phaser.GameObjects.Text;
  private cursorVisible = true;
  private cursorTimer?: Phaser.Time.TimerEvent;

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
      levelReached: data?.levelReached ?? 1,
      gameOverReason: data?.gameOverReason ?? 'lives',
    };
    this.transitioning = false;
    this.qualifiesForTop5 = storageSystem.qualifiesForLeaderboard(
      this.summary.mode,
      this.summary.score,
    );
    this.leaderboardSaved = false;
    this.playerName = sanitizePlayerName(storageSystem.getPlayerName());
    this.pickerContainer = undefined;
    this.nameBoxGfx = undefined;
    this.nameText = undefined;
    this.cursorVisible = true;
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
      level: this.summary.levelReached ?? 1,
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

    const showUnlockBanner = this.summary.newlyUnlockedPasarMalam;
    const compact = this.qualifiesForTop5 || showUnlockBanner;

    // Centered Stardew carved-wood & parchment plaque
    const panelX = 76;
    const panelW = 328;
    const panelY = compact ? 8 : 20;
    const panelH = compact ? 254 : 228;

    createWoodPanel(this, panelX, panelY, panelW, panelH, {
      fillColor: PALETTE.parchment,
      rivets: true,
    }).setDepth(10);

    // Header wooden ribbon
    const ribbonH = compact ? 26 : 30;
    createWoodPanel(this, panelX + 24, panelY + 8, panelW - 48, ribbonH, {
      fillColor: PALETTE.woodDark,
      rivets: true,
    }).setDepth(11);

    this.add
      .text(NATIVE_WIDTH / 2, panelY + 8 + Math.round(ribbonH / 2), 'GAME OVER', {
        fontFamily: FONT_FAMILY,
        fontSize: compact ? '11px' : '13px',
        color: PALETTE.hex.chiliRed,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(12);

    // Active Mode label (or funny dirty-floor alert) under header
    const isDirtyGameOver = this.summary.gameOverReason === 'dirty';
    const modeTitle = this.summary.mode === 'pasar-malam' ? 'PASAR MALAM' : 'MAMAK STALL';
    this.add
      .text(
        NATIVE_WIDTH / 2,
        panelY + ribbonH + 14,
        isDirtyGameOver ? 'KEDAI TOO DIRTY!' : modeTitle,
        {
          fontFamily: FONT_FAMILY,
          fontSize: isDirtyGameOver ? '8px' : '7px',
          color: isDirtyGameOver
            ? PALETTE.hex.chiliRed
            : this.summary.mode === 'pasar-malam'
              ? '#3B3175'
              : PALETTE.hex.woodMid,
          ...(isDirtyGameOver
            ? { stroke: PALETTE.hex.woodOutline, strokeThickness: 2 }
            : {}),
        },
      )
      .setOrigin(0.5)
      .setDepth(12);

    // Recessed parchment stats ledger
    const ledgerY = panelY + ribbonH + 22;
    const ledgerH = compact ? 74 : 92;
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
      {
        label: 'LEVEL REACHED',
        value: `LV. ${this.summary.levelReached ?? 1}`,
        accent: (this.summary.levelReached ?? 1) >= 2 ? PALETTE.hex.chiliRed : undefined,
      },
    ];

    const rowStep = compact ? 13 : 17;
    const firstRowOffset = compact ? 10 : 12;
    rows.forEach((row, idx) => {
      const rowY = ledgerY + firstRowOffset + idx * rowStep;
      this.add
        .text(panelX + 28, rowY, row.label, {
          fontFamily: FONT_FAMILY,
          fontSize: compact ? '7px' : '8px',
          color: PALETTE.hex.woodDark,
        })
        .setOrigin(0, 0.5)
        .setDepth(12);

      this.add
        .text(panelX + panelW - 28, rowY, row.value, {
          fontFamily: FONT_FAMILY,
          fontSize: compact ? '8px' : '9px',
          color: row.accent ?? PALETTE.hex.woodOutline,
        })
        .setOrigin(1, 0.5)
        .setDepth(12);
    });

    // Golden starburst badge if player achieved a NEW BEST score
    if (this.summary.isNewBest) {
      const badgeContainer = this.add.container(panelX + panelW - 14, panelY + 34).setDepth(15);
      const badgeG = this.add.graphics();
      drawStarburstBadge(badgeG, 0, 0, 15, PALETTE.goldAccent, PALETTE.woodOutline, PALETTE.chiliRed);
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

    let nextY = ledgerY + ledgerH + 5;

    // Pasar Malam unlock CTA button (compact single-row button so layout never crowds)
    if (showUnlockBanner) {
      createWoodButton(this, {
        x: NATIVE_WIDTH / 2,
        y: nextY + 11,
        width: 288,
        height: 22,
        label: 'PASAR MALAM UNLOCKED! PLAY',
        fontSize: 7,
        variant: 'pasar',
        depth: 12,
        onClick: () => this.startMode('pasar-malam'),
      });
      nextY += 25;
    }

    // Top-5 3-letter arcade initials picker
    if (this.qualifiesForTop5) {
      this.buildInitialsPicker(panelX + 18, nextY, panelW - 36, 50);
    }

    // Bottom action row: PLAY AGAIN, MENU, TITLE
    const btnY = compact ? panelY + panelH - 22 : panelY + panelH - 30;
    createWoodButton(this, {
      x: 158,
      y: btnY,
      width: 112,
      height: 26,
      label: 'PLAY AGAIN',
      fontSize: 7,
      variant: 'pandan',
      depth: 12,
      onClick: () => this.startMode(this.summary.mode),
    });

    createWoodButton(this, {
      x: 258,
      y: btnY,
      width: 72,
      height: 26,
      label: 'MENU',
      fontSize: 7,
      variant: 'gold',
      depth: 12,
      onClick: () => this.openMenuBook(),
    });

    createWoodButton(this, {
      x: 340,
      y: btnY,
      width: 74,
      height: 26,
      label: 'TITLE',
      fontSize: 7,
      variant: 'wood',
      depth: 12,
      onClick: () => this.goToTitle(),
    });

    this.setupKeyboard();
  }

  private buildInitialsPicker(x: number, y: number, w: number, h: number): void {
    this.pickerRect = { x, y, w, h };
    const container = this.add.container(0, 0).setDepth(13);
    this.pickerContainer = container;

    const bg = createWoodPanel(this, x, y, w, h, {
      fillColor: PALETTE.woodDark,
      frameColor: PALETTE.goldAccent,
      highlightColor: 0xffe066,
      shadowColor: PALETTE.woodMid,
      rivets: false,
    });
    container.add(bg);

    const centerY = y + Math.round(h / 2);

    // Left title callout
    container.add(
      this.add
        .text(x + 12, centerY - 7, 'TOP 5!', {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color: PALETTE.hex.goldAccent,
          stroke: PALETTE.hex.woodOutline,
          strokeThickness: 2,
        })
        .setOrigin(0, 0.5),
    );
    container.add(
      this.add
        .text(x + 12, centerY + 8, 'YOUR NAME', {
          fontFamily: FONT_FAMILY,
          fontSize: '5px',
          color: PALETTE.hex.parchment,
        })
        .setOrigin(0, 0.5),
    );

    const boxX = x + 84;
    const boxY = centerY - 12;
    const boxW = 128;
    const boxH = 24;

    const nameBoxGfx = this.add.graphics();
    nameBoxGfx.fillStyle(PALETTE.goldAccent, 1);
    nameBoxGfx.fillRect(boxX, boxY, boxW, boxH);
    nameBoxGfx.fillStyle(0xfff8dc, 1);
    nameBoxGfx.fillRect(boxX + 2, boxY + 2, boxW - 4, boxH - 4);
    this.nameBoxGfx = nameBoxGfx;
    container.add(nameBoxGfx);

    const nameText = this.add
      .text(boxX + 8, centerY + 1, `${this.playerName}_`, {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(0, 0.5);
    this.nameText = nameText;
    container.add(nameText);

    const boxZone = this.add
      .zone(boxX + Math.round(boxW / 2), centerY, boxW, boxH)
      .setInteractive({ useHandCursor: true });
    boxZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      audioSystem.unlock();
      audioSystem.playButton();
      if (pointer.wasTouch && typeof window !== 'undefined' && typeof window.prompt === 'function') {
        const entered = window.prompt(
          `Enter Player Name (max ${MAX_PLAYER_NAME_LENGTH} chars):`,
          this.playerName,
        );
        if (entered !== null) {
          this.playerName = sanitizePlayerName(entered);
          this.redrawNameDisplay();
        }
      }
    });
    container.add(boxZone);

    // Pandan-green SAVE button
    const saveBtn = createWoodButton(this, {
      x: x + w - 40,
      y: centerY,
      width: 62,
      height: 24,
      label: 'SAVE',
      fontSize: 7,
      variant: 'pandan',
      onClick: () => this.saveLeaderboardInitials(),
    });
    container.add(saveBtn.container);

    this.cursorTimer = this.time.addEvent({
      delay: 420,
      loop: true,
      callback: () => {
        if (this.leaderboardSaved) return;
        this.cursorVisible = !this.cursorVisible;
        this.redrawNameDisplay();
      },
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cursorTimer?.remove();
    });

    this.redrawNameDisplay();
  }

  private redrawNameDisplay(): void {
    if (!this.nameText || !this.nameBoxGfx) return;
    const cursor = !this.leaderboardSaved && this.cursorVisible ? '_' : '';
    this.nameText.setText(`${this.playerName}${cursor}`);
  }

  private saveLeaderboardInitials(): void {
    if (!this.qualifiesForTop5 || this.leaderboardSaved || !this.pickerContainer) {
      return;
    }

    const sanitized = sanitizePlayerName(this.playerName);
    this.playerName = sanitized;
    const { rank } = storageSystem.addLeaderboardEntry(this.summary.mode, {
      initials: sanitized,
      score: this.summary.score,
      timeSeconds: Math.floor(this.summary.elapsedSeconds),
    });

    this.leaderboardSaved = true;
    this.cursorTimer?.remove();
    audioSystem.unlock();
    audioSystem.playUnlock();

    const { x: boxX, y: boxY, w: boxW, h: boxH } = this.pickerRect;

    this.pickerContainer.removeAll(true);
    const confirmBg = createWoodPanel(this, boxX, boxY, boxW, boxH, {
      fillColor: PALETTE.pandanGreen,
      frameColor: PALETTE.goldAccent,
      highlightColor: 0xffe066,
      shadowColor: PALETTE.woodDark,
      rivets: true,
    });
    const confirmText = this.add
      .text(NATIVE_WIDTH / 2, boxY + 21, `SAVED TO TOP 5 (#${Math.max(1, rank)})!`, {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    const subText = this.add
      .text(
        NATIVE_WIDTH / 2,
        boxY + 38,
        `${sanitized}  -  ${String(this.summary.score).padStart(5, '0')} PTS`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color: PALETTE.hex.parchment,
          stroke: PALETTE.hex.woodOutline,
          strokeThickness: 2,
        },
      )
      .setOrigin(0.5);

    this.pickerContainer.add([confirmBg, confirmText, subText]);
  }

  private setupKeyboard(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) return;

    keyboard.on('keydown', (event: KeyboardEvent) => {
      if (this.transitioning) return;

      if (event.key === 'Escape') {
        this.goToTitle();
        return;
      }

      if (this.qualifiesForTop5 && !this.leaderboardSaved) {
        if (event.key === 'Enter') {
          this.saveLeaderboardInitials();
          return;
        }
        if (event.key === 'Backspace') {
          audioSystem.unlock();
          audioSystem.playButton();
          this.playerName = this.playerName.slice(0, -1);
          this.cursorVisible = true;
          this.redrawNameDisplay();
          return;
        }
        if (/^[a-zA-Z0-9]$/.test(event.key) && this.playerName.length < MAX_PLAYER_NAME_LENGTH) {
          audioSystem.unlock();
          audioSystem.playButton();
          this.playerName += event.key.toUpperCase();
          this.cursorVisible = true;
          this.redrawNameDisplay();
          return;
        }
        return;
      }

      if (event.key === 'Enter' || event.key === ' ') {
        this.startMode(this.summary.mode);
      }
    });
  }

  private startMode(mode: GameMode): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioSystem.unlock();
    this.scene.start('GameScene', { mode });
  }

  private openMenuBook(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioSystem.unlock();
    this.scene.start('MenuBookScene', { tab: 'top5', mode: this.summary.mode });
  }

  private goToTitle(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioSystem.unlock();
    this.scene.start('TitleScene');
  }
}
