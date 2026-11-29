import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import { storageSystem } from '../systems/StorageSystem';
import {
  FONT_FAMILY,
  type GameMode,
  NATIVE_HEIGHT,
  NATIVE_WIDTH,
  PALETTE,
  setDebugState,
} from '../types/game';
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
  private pasarPreviewBg!: Phaser.GameObjects.Image;
  private leftFood!: Phaser.GameObjects.Image;
  private rightFood!: Phaser.GameObjects.Image;
  private lockedToastContainer?: Phaser.GameObjects.Container;
  private lockedToastTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super('TitleScene');
  }

  create(): void {
    this.started = false;
    this.lockedToastContainer = undefined;
    this.lockedToastTimer = undefined;
    audioSystem.setBossTempo(false);
    audioSystem.setPaused(false);
    audioSystem.startBgm('mamak');

    const mamakBest = storageSystem.getBestScore('mamak');
    const pasarBest = storageSystem.getBestScore('pasar-malam');
    const pasarUnlocked = storageSystem.isPasarMalamUnlocked();
    const selectedChar = storageSystem.getSelectedCharacter();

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
      pasarMalamUnlocked: pasarUnlocked,
      selectedCharacter: selectedChar,
    });

    // Day Mamak background + hidden Pasar Malam preview layer for hover
    this.add.image(0, 0, 'bg-mamak-day').setOrigin(0, 0).setDepth(0);
    this.pasarPreviewBg = this.add
      .image(0, 0, 'bg-pasar-malam')
      .setOrigin(0, 0)
      .setAlpha(0)
      .setDepth(1);

    // Subtle atmospheric vignette so signboard pops cleanly
    const overlay = this.add.graphics().setDepth(2);
    overlay.fillStyle(PALETTE.woodOutline, 0.22);
    overlay.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    // Hanging wooden chains from top edge to signboard
    const decor = this.add.graphics().setDepth(9);
    drawWoodChain(decor, 154, 0, 18);
    drawWoodChain(decor, 326, 0, 18);

    // Subtle pixel tropical leaf accents peeking from upper signboard corners
    drawPixelLeafCluster(decor, 118, 22, false);
    drawPixelLeafCluster(decor, 362, 22, true);

    // Animated Selected Hero preview in the foreground
    const heroPreview = this.add.sprite(66, 204, selectedChar, 0).setDepth(4);
    heroPreview.play(`${selectedChar}-idle`);
    this.tweens.add({
      targets: heroPreview,
      y: 202,
      duration: 550,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Decorative food icons cleanly flanking the signboard
    this.leftFood = this.add.image(46, 60, 'roti-canai').setDepth(6);
    this.rightFood = this.add.image(434, 60, 'teh-tarik').setDepth(6);
    this.tweens.add({
      targets: [this.leftFood, this.rightFood],
      y: 54,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Stacked two-line Stardew carved-wood signboard ("MAMAK" / "MANIA")
    createWoodPanel(this, 114, 14, 252, 86, {
      fillColor: PALETTE.woodMid,
      innerTrimColor: PALETTE.woodDark,
      woodPlanks: true,
      rivets: true,
    }).setDepth(10);

    this.add
      .text(NATIVE_WIDTH / 2, 38, 'MAMAK', {
        fontFamily: FONT_FAMILY,
        fontSize: '22px',
        color: '#FFE8A3',
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.add
      .text(NATIVE_WIDTH / 2, 65, 'MANIA', {
        fontFamily: FONT_FAMILY,
        fontSize: '22px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.add
      .text(NATIVE_WIDTH / 2, 87, 'MALAYSIAN STREET ARCADE', {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.parchment,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Compact top-left carved-wood MENU & STORY buttons stacked cleanly clear of signboard
    createWoodButton(this, {
      x: 38,
      y: 16,
      width: 58,
      height: 20,
      label: 'MENU',
      fontSize: 7,
      variant: 'gold',
      depth: 14,
      onClick: () => {
        if (this.started) return;
        this.started = true;
        audioSystem.unlock();
        this.scene.start('MenuBookScene', { tab: 'dishes' });
      },
    });

    createWoodButton(this, {
      x: 38,
      y: 40,
      width: 58,
      height: 20,
      label: 'STORY',
      fontSize: 7,
      variant: 'wood',
      depth: 14,
      onClick: () => {
        if (this.started) return;
        this.started = true;
        audioSystem.unlock();
        this.scene.start('StoryIntroScene', { mode: 'mamak', forceReplay: true });
      },
    });

    // Compact top-right Audio Mute/Unmute wood button
    this.muteButton = createWoodButton(this, {
      x: 440,
      y: 16,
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

    // Best Score parchment plaque (shows per-mode best scores once Pasar Malam is unlocked)
    const bestPanelW = pasarUnlocked ? 344 : 188;
    const bestPanelX = Math.round((NATIVE_WIDTH - bestPanelW) / 2);
    createWoodPanel(this, bestPanelX, 105, bestPanelW, 24, {
      fillColor: PALETTE.parchment,
      rivets: false,
    }).setDepth(10);

    const bestLabel = pasarUnlocked
      ? `MAMAK BEST: ${mamakBest}  |  PASAR BEST: ${pasarBest}`
      : `BEST SCORE: ${mamakBest}`;
    this.add
      .text(NATIVE_WIDTH / 2, 117, bestLabel, {
        fontFamily: FONT_FAMILY,
        fontSize: pasarUnlocked ? '7px' : '8px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Primary PLAY MAMAK button
    createWoodButton(this, {
      x: NATIVE_WIDTH / 2,
      y: 152,
      width: 196,
      height: 30,
      label: 'PLAY MAMAK',
      fontSize: 10,
      variant: 'pandan',
      depth: 12,
      onClick: () => this.startGame('mamak'),
      onHover: (hovered) => {
        if (hovered && pasarUnlocked) {
          this.setPasarPreview(false);
        }
      },
    });

    // Mode Selector: PASAR MALAM button right below PLAY MAMAK
    if (pasarUnlocked) {
      createWoodButton(this, {
        x: NATIVE_WIDTH / 2,
        y: 188,
        width: 196,
        height: 28,
        label: 'PASAR MALAM',
        fontSize: 9,
        variant: 'pasar',
        depth: 12,
        onClick: () => this.startGame('pasar-malam'),
        onHover: (hovered) => this.setPasarPreview(hovered),
      });

      this.add
        .text(NATIVE_WIDTH / 2, 211, 'NIGHT MARKET MODE UNLOCKED!', {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color: PALETTE.hex.goldAccent,
          stroke: PALETTE.hex.woodOutline,
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(11);
    } else {
      const lockedBtn = createWoodButton(this, {
        x: NATIVE_WIDTH / 2,
        y: 188,
        width: 212,
        height: 28,
        label: 'PASAR MALAM (LOCKED)',
        fontSize: 7,
        variant: 'locked',
        depth: 12,
        silent: true,
        onClick: () => this.handleLockedPasarClick(lockedBtn),
      });

      this.add
        .text(NATIVE_WIDTH / 2, 211, 'UNLOCK: 1,000 PTS OR 60s', {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color: PALETTE.hex.parchment,
          stroke: PALETTE.hex.woodOutline,
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(11);
    }

    // Compact controls hint strip at the bottom (adapts for coarse/mobile viewports)
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    createWoodPanel(this, 24, 236, 432, 24, {
      fillColor: PALETTE.woodDark,
      alpha: 0.94,
    }).setDepth(10);

    const controlsHint = isCoarsePointer
      ? 'DRAG: MOVE  |  SWIPE OR TAP: DASH'
      : 'A/D OR ARROWS: MOVE  |  SPACE/SHIFT: DASH  |  P: PAUSE';

    this.add
      .text(NATIVE_WIDTH / 2, 248, controlsHint, {
        fontFamily: FONT_FAMILY,
        fontSize: isCoarsePointer ? '7px' : '6px',
        color: PALETTE.hex.parchment,
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Unlock audio on any user gesture
    this.input.once('pointerdown', () => audioSystem.unlock());
    this.input.keyboard?.once('keydown', () => audioSystem.unlock());

    // Keyboard shortcuts to start Mamak mode
    this.input.keyboard?.on('keydown-ENTER', () => this.startGame('mamak'));
    this.input.keyboard?.on('keydown-SPACE', () => this.startGame('mamak'));
  }

  private setPasarPreview(active: boolean): void {
    this.tweens.killTweensOf(this.pasarPreviewBg);
    this.tweens.add({
      targets: this.pasarPreviewBg,
      alpha: active ? 1 : 0,
      duration: 200,
      ease: 'Sine.easeOut',
    });
    this.leftFood.setTexture(active ? 'ramly-burger' : 'roti-canai');
    this.rightFood.setTexture(active ? 'cendol' : 'teh-tarik');
  }

  private handleLockedPasarClick(btn: WoodButtonHandle): void {
    audioSystem.unlock();
    audioSystem.playLocked();

    // Gentle wood-shake feedback
    const baseX = Math.round(NATIVE_WIDTH / 2);
    this.tweens.killTweensOf(btn.container);
    btn.container.x = baseX;
    this.tweens.add({
      targets: btn.container,
      x: baseX + 4,
      duration: 42,
      yoyo: true,
      repeat: 3,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        btn.container.x = baseX;
      },
    });

    // Show friendly reminder toast
    this.showLockedReminderToast();
  }

  private showLockedReminderToast(): void {
    if (this.lockedToastTimer) {
      this.lockedToastTimer.remove(false);
    }
    if (this.lockedToastContainer) {
      this.lockedToastContainer.destroy();
    }

    const toast = this.add.container(NATIVE_WIDTH / 2, 224).setDepth(25);
    const panel = createWoodPanel(this, -124, -11, 248, 22, {
      fillColor: PALETTE.woodDark,
    });
    const txt = this.add
      .text(0, 0, 'SCORE 1,000 OR SURVIVE 60s!', {
        fontFamily: FONT_FAMILY,
        fontSize: '7px',
        color: PALETTE.hex.goldAccent,
      })
      .setOrigin(0.5);
    toast.add([panel, txt]);
    toast.setAlpha(0);
    this.lockedToastContainer = toast;

    this.tweens.add({
      targets: toast,
      alpha: 1,
      y: 222,
      duration: 140,
      ease: 'Quad.easeOut',
    });

    this.lockedToastTimer = this.time.delayedCall(1800, () => {
      if (!toast.active) return;
      this.tweens.add({
        targets: toast,
        alpha: 0,
        duration: 200,
        onComplete: () => {
          toast.destroy();
          if (this.lockedToastContainer === toast) {
            this.lockedToastContainer = undefined;
          }
        },
      });
    });
  }

  private startGame(mode: GameMode): void {
    if (this.started) {
      return;
    }
    this.started = true;
    audioSystem.unlock();
    if (!storageSystem.hasSeenStory(mode)) {
      this.scene.start('StoryIntroScene', { mode });
      return;
    }
    this.scene.start('GameScene', { mode });
  }
}
