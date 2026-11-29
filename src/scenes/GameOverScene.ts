import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import { sanitizeInitials } from '../systems/ProgressionSystem';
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

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export class GameOverScene extends Phaser.Scene {
  private summary!: RunSummary;
  private transitioning = false;
  private muteButton!: WoodButtonHandle;

  // Top-5 arcade initials entry state
  private qualifiesForTop5 = false;
  private leaderboardSaved = false;
  private initials: [string, string, string] = ['A', 'A', 'A'];
  private activeSlot = 0;
  private pickerContainer?: Phaser.GameObjects.Container;
  private pickerRect = { x: 94, y: 140, w: 292, h: 56 };
  private slotTexts: Phaser.GameObjects.Text[] = [];
  private slotBoxes?: Phaser.GameObjects.Graphics;
  private slotPositions: Array<{ x: number; y: number }> = [];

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
    this.qualifiesForTop5 = storageSystem.qualifiesForLeaderboard(
      this.summary.mode,
      this.summary.score,
    );
    this.leaderboardSaved = false;
    const last = sanitizeInitials(storageSystem.getLastInitials());
    this.initials = [last[0] ?? 'A', last[1] ?? 'A', last[2] ?? 'A'];
    this.activeSlot = 0;
    this.slotTexts = [];
    this.slotPositions = [];
    this.pickerContainer = undefined;
    this.slotBoxes = undefined;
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

    // Active Mode label under header
    const modeTitle = this.summary.mode === 'pasar-malam' ? 'PASAR MALAM' : 'MAMAK STALL';
    this.add
      .text(NATIVE_WIDTH / 2, panelY + ribbonH + 14, modeTitle, {
        fontFamily: FONT_FAMILY,
        fontSize: '7px',
        color: this.summary.mode === 'pasar-malam' ? '#3B3175' : PALETTE.hex.woodMid,
      })
      .setOrigin(0.5)
      .setDepth(12);

    // Recessed parchment stats ledger
    const ledgerY = panelY + ribbonH + 22;
    const ledgerH = compact ? 66 : 86;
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

    const rowStep = compact ? 15 : 20;
    const firstRowOffset = compact ? 10 : 13;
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

    let nextY = ledgerY + ledgerH + 6;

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
      nextY += 27;
    }

    // Top-5 3-letter arcade initials picker
    if (this.qualifiesForTop5) {
      this.buildInitialsPicker(panelX + 18, nextY, panelW - 36, 56);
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

    // Left title callout
    container.add(
      this.add
        .text(x + 12, y + 20, 'TOP 5!', {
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
        .text(x + 12, y + 35, 'INITIALS', {
          fontFamily: FONT_FAMILY,
          fontSize: '5px',
          color: PALETTE.hex.parchment,
        })
        .setOrigin(0, 0.5),
    );

    const slotBoxes = this.add.graphics();
    this.slotBoxes = slotBoxes;
    container.add(slotBoxes);

    this.slotTexts = [];
    this.slotPositions = [];

    const firstSlotX = x + 104;
    const slotSpacing = 32;
    const centerY = y + Math.round(h / 2);

    for (let i = 0; i < 3; i++) {
      const sx = firstSlotX + i * slotSpacing;
      this.slotPositions.push({ x: sx, y: centerY });

      // Up arrow button
      const upBtn = this.createArrowButton(sx, centerY - 17, 'up', () => {
        this.activeSlot = i;
        this.stepSlotLetter(i, 1);
      });
      container.add(upBtn);

      // Clickable letter box zone
      const slotZone = this.add
        .zone(sx, centerY, 22, 18)
        .setInteractive({ useHandCursor: true });
      slotZone.on('pointerdown', () => {
        audioSystem.unlock();
        audioSystem.playButton();
        this.activeSlot = i;
        this.redrawInitialsSlots();
      });
      container.add(slotZone);

      const letterTxt = this.add
        .text(sx, centerY + 1, this.initials[i], {
          fontFamily: FONT_FAMILY,
          fontSize: '9px',
          color: PALETTE.hex.woodOutline,
        })
        .setOrigin(0.5);
      this.slotTexts.push(letterTxt);
      container.add(letterTxt);

      // Down arrow button
      const downBtn = this.createArrowButton(sx, centerY + 17, 'down', () => {
        this.activeSlot = i;
        this.stepSlotLetter(i, -1);
      });
      container.add(downBtn);
    }

    // Pandan-green SAVE button
    const saveBtn = createWoodButton(this, {
      x: x + w - 42,
      y: centerY,
      width: 66,
      height: 24,
      label: 'SAVE',
      fontSize: 7,
      variant: 'pandan',
      onClick: () => this.saveLeaderboardInitials(),
    });
    container.add(saveBtn.container);

    this.redrawInitialsSlots();
  }

  private createArrowButton(
    x: number,
    y: number,
    dir: 'up' | 'down',
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(Math.round(x), Math.round(y));
    const g = this.add.graphics();
    const w = 22;
    const h = 11;

    const draw = (fill: number): void => {
      g.clear();
      g.fillStyle(PALETTE.woodOutline, 1);
      g.fillRect(-11, -5, w, h);
      g.fillStyle(fill, 1);
      g.fillRect(-10, -4, w - 2, h - 2);

      // Crisp pixel-art triangle
      g.fillStyle(PALETTE.parchment, 1);
      if (dir === 'up') {
        g.fillRect(-1, -2, 2, 1);
        g.fillRect(-2, -1, 4, 1);
        g.fillRect(-3, 0, 6, 1);
        g.fillRect(-4, 1, 8, 1);
      } else {
        g.fillRect(-4, -2, 8, 1);
        g.fillRect(-3, -1, 6, 1);
        g.fillRect(-2, 0, 4, 1);
        g.fillRect(-1, 1, 2, 1);
      }
    };

    draw(PALETTE.woodMid);
    c.add(g);
    c.setSize(w, h);
    c.setInteractive({ useHandCursor: true });

    c.on('pointerover', () => draw(PALETTE.woodLight));
    c.on('pointerout', () => draw(PALETTE.woodMid));
    c.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation?.();
      audioSystem.unlock();
      draw(PALETTE.woodDark);
    });
    c.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation?.();
      draw(PALETTE.woodLight);
      audioSystem.playButton();
      onClick();
    });

    return c;
  }

  private stepSlotLetter(slotIdx: number, delta: number): void {
    const current = this.initials[slotIdx];
    const currentIdx = Math.max(0, ALPHABET.indexOf(current));
    const nextIdx = (currentIdx + delta + ALPHABET.length) % ALPHABET.length;
    this.initials[slotIdx] = ALPHABET[nextIdx];
    this.redrawInitialsSlots();
  }

  private redrawInitialsSlots(): void {
    if (!this.slotBoxes) return;
    this.slotBoxes.clear();

    this.slotPositions.forEach((pos, idx) => {
      const isActive = idx === this.activeSlot;
      this.slotBoxes!.fillStyle(
        isActive ? PALETTE.goldAccent : PALETTE.woodOutline,
        1,
      );
      this.slotBoxes!.fillRect(pos.x - 11, pos.y - 9, 22, 18);
      this.slotBoxes!.fillStyle(PALETTE.parchment, 1);
      this.slotBoxes!.fillRect(pos.x - 9, pos.y - 7, 18, 14);
      this.slotTexts[idx]?.setText(this.initials[idx]);
    });
  }

  private saveLeaderboardInitials(): void {
    if (!this.qualifiesForTop5 || this.leaderboardSaved || !this.pickerContainer) {
      return;
    }

    const sanitized = sanitizeInitials(this.initials.join(''));
    const { rank } = storageSystem.addLeaderboardEntry(this.summary.mode, {
      initials: sanitized,
      score: this.summary.score,
      timeSeconds: Math.floor(this.summary.elapsedSeconds),
    });

    this.leaderboardSaved = true;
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
          this.activeSlot = Math.max(0, this.activeSlot - 1);
          this.redrawInitialsSlots();
          return;
        }
        if (event.key === 'ArrowLeft') {
          this.activeSlot = (this.activeSlot + 2) % 3;
          this.redrawInitialsSlots();
          return;
        }
        if (event.key === 'ArrowRight') {
          this.activeSlot = (this.activeSlot + 1) % 3;
          this.redrawInitialsSlots();
          return;
        }
        if (event.key === 'ArrowUp') {
          audioSystem.unlock();
          audioSystem.playButton();
          this.stepSlotLetter(this.activeSlot, 1);
          return;
        }
        if (event.key === 'ArrowDown') {
          audioSystem.unlock();
          audioSystem.playButton();
          this.stepSlotLetter(this.activeSlot, -1);
          return;
        }
        if (/^[a-zA-Z]$/.test(event.key)) {
          audioSystem.unlock();
          audioSystem.playButton();
          this.initials[this.activeSlot] = event.key.toUpperCase();
          this.activeSlot = Math.min(2, this.activeSlot + 1);
          this.redrawInitialsSlots();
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
