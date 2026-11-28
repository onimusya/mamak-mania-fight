import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import { BossSystem, type BossThrowPlan } from '../systems/BossSystem';
import {
  getBombChance,
  getGravityY,
  getHorizontalSpread,
  getLaunchSpeed,
  getThrowIntervalMs,
} from '../systems/DifficultySystem';
import { ScoreSystem } from '../systems/ScoreSystem';
import { shouldUnlockPasarMalam, storageSystem } from '../systems/StorageSystem';
import {
  computeCurvedX,
  createTehTarikMotionConfig,
  getNextTehTarikDelayMs,
  TEH_TARIK_DEF,
  type TehTarikMotionConfig,
} from '../systems/TehTarikSystem';
import {
  FONT_FAMILY,
  type FoodDefinition,
  formatTimeMMSS,
  type GameMode,
  MAMAK_FOODS,
  MAMAK_HAZARD,
  NATIVE_HEIGHT,
  NATIVE_WIDTH,
  PALETTE,
  type RunSummary,
  setDebugState,
} from '../types/game';
import {
  createWoodButton,
  createWoodPanel,
  drawPixelClockIcon,
  drawStarburstBadge,
  type WoodButtonHandle,
} from '../ui/WoodPanel';

interface FallingItemData {
  def: FoodDefinition;
  spinSpeed: number;
  curved?: TehTarikMotionConfig;
  ageSec: number;
  glow?: Phaser.GameObjects.Arc;
}

const CHEF_MIN_X = 110;
const CHEF_MAX_X = 370;
const CHEF_Y = 98;
const THROW_ORIGIN_Y = 108;

const PLAYER_MIN_X = 36;
const PLAYER_MAX_X = 444;
const PLAYER_Y = 232;
const PLAYER_SPEED = 185;
const DASH_SPEED = 430;
const DASH_DURATION_MS = 160;
const DASH_COOLDOWN_MS = 1100;
const INVULN_DURATION_MS = 1200;
const GROUND_MISS_Y = 258;

export class GameScene extends Phaser.Scene {
  private mode: GameMode = 'mamak';
  private scoreSystem!: ScoreSystem;
  private bossSystem!: BossSystem;

  private chef!: Phaser.GameObjects.Sprite;
  private chefBaseX = 240;
  private chefDir = 1;
  private chefThrowAnimUntil = 0;

  private player!: Phaser.Physics.Arcade.Sprite;
  private facingDir = 1;
  private dashEndTime = 0;
  private dashCooldownUntil = 0;
  private invulnUntil = 0;
  private hurtAnimUntil = 0;
  private isEnding = false;
  private isPaused = false;
  private lastMultiplier = 1;

  private elapsedMs = 0;
  private nextThrowAtMs = 650;
  private nextTehTarikAtMs = 10000;

  private itemsGroup!: Phaser.Physics.Arcade.Group;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private keyP!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private pointerDragActive = false;
  private pointerTargetX = 240;

  // HUD
  private heartSprites: Phaser.GameObjects.Image[] = [];
  private timerText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboBadgeContainer!: Phaser.GameObjects.Container;
  private comboBadgeBg!: Phaser.GameObjects.Graphics;
  private comboBadgeText!: Phaser.GameObjects.Text;
  private soundButton!: WoodButtonHandle;
  private pauseButton!: WoodButtonHandle;
  private dashBarBg!: Phaser.GameObjects.Graphics;
  private dashBarFill!: Phaser.GameObjects.Graphics;
  private dashButton!: WoodButtonHandle;

  // Boss Warning Banner
  private bossBannerContainer!: Phaser.GameObjects.Container;

  // Pause Modal
  private pauseModalContainer!: Phaser.GameObjects.Container;
  private pauseSoundButton!: WoodButtonHandle;

  constructor() {
    super('GameScene');
  }

  init(data?: { mode?: GameMode }): void {
    this.mode = data?.mode ?? 'mamak';
  }

  create(): void {
    this.scoreSystem = new ScoreSystem(3);
    this.bossSystem = new BossSystem();
    this.elapsedMs = 0;
    this.nextThrowAtMs = 650;
    this.nextTehTarikAtMs = getNextTehTarikDelayMs(true);
    this.chefBaseX = 240;
    this.chefDir = 1;
    this.chefThrowAnimUntil = 0;
    this.facingDir = 1;
    this.dashEndTime = 0;
    this.dashCooldownUntil = 0;
    this.invulnUntil = 0;
    this.hurtAnimUntil = 0;
    this.isEnding = false;
    this.isPaused = false;
    this.lastMultiplier = 1;
    this.pointerDragActive = false;
    this.pointerTargetX = 240;
    this.heartSprites = [];

    // Ensure physics & tweens are active if coming from a paused restart
    this.physics.world.resume();
    this.tweens.resumeAll();

    // Start upbeat 16-bit BGM
    audioSystem.setBossTempo(false);
    audioSystem.startBgm();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      audioSystem.setBossTempo(false);
      audioSystem.setPaused(false);
      audioSystem.stopBgm();
    });

    // Background (480x270)
    this.add.image(0, 0, 'bg-mamak-day').setOrigin(0, 0).setDepth(0);

    // Mamak Chef pacing behind the top stall counter (occluded by foreground counter slice)
    this.chef = this.add.sprite(240, CHEF_Y, 'chef', 0).setScale(1.15).setDepth(5);
    this.chef.play('chef-walk');

    // Foreground wooden counter overlay so Chef stands genuinely behind the counter
    this.add
      .image(0, 0, 'bg-mamak-day')
      .setOrigin(0, 0)
      .setCrop(0, 115, 480, 48)
      .setDepth(7);

    // Hungry Customer along the tiled floor
    this.player = this.physics.add.sprite(240, PLAYER_Y, 'customer', 0).setDepth(10);
    this.player.play('customer-idle');
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    playerBody.setAllowGravity(false);
    playerBody.setSize(34, 26);
    playerBody.setOffset(7, 10);

    // Falling items physics group
    this.itemsGroup = this.physics.add.group({
      runChildUpdate: false,
    });

    // Overlap between customer tray hitbox and falling items
    this.physics.add.overlap(
      this.player,
      this.itemsGroup,
      (_playerObj, itemObj) => {
        this.handleItemCatchOrHit(itemObj as Phaser.Physics.Arcade.Sprite);
      },
      undefined,
      this,
    );

    this.setupHud();
    this.setupBossBanner();
    this.setupPauseModal();
    this.setupInput();
    this.syncHud();
    this.publishDebugState();
  }

  update(_time: number, delta: number): void {
    if (this.isPaused) {
      return;
    }

    const dt = Math.min(delta, 50);

    if (!this.isEnding) {
      this.elapsedMs += dt;
      this.updateBossEvent(dt);
      this.updateChef(dt);
      this.updatePlayer(dt);
      this.updateSpawning();
    }

    this.updateFallingItems(dt);
    this.updateDashBar();
    this.timerText.setText(formatTimeMMSS(this.elapsedMs / 1000));
    this.publishDebugState();
  }

  private setupHud(): void {
    // Top-left carved-wood plaque: 3 hearts + pixel clock + MM:SS timer
    createWoodPanel(this, 6, 6, 138, 28, {
      fillColor: PALETTE.parchment,
    }).setDepth(20);

    for (let i = 0; i < 3; i++) {
      const heart = this.add
        .image(22 + i * 16, 20, 'heart')
        .setDisplaySize(14, 14)
        .setDepth(21);
      this.heartSprites.push(heart);
    }

    const clockG = this.add.graphics().setDepth(21);
    drawPixelClockIcon(clockG, 79, 20);

    this.timerText = this.add
      .text(135, 20, '00:00', {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(1, 0.5)
      .setDepth(21);

    // Top-right carved-wood plaque: 5-digit padded Score + Golden Starburst Combo Badge
    createWoodPanel(this, 290, 6, 126, 28, {
      fillColor: PALETTE.parchment,
    }).setDepth(20);

    this.scoreText = this.add
      .text(300, 20, '00000', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(0, 0.5)
      .setDepth(21);

    // Golden Starburst Combo Badge
    this.comboBadgeContainer = this.add.container(394, 20).setDepth(22);
    this.comboBadgeBg = this.add.graphics();
    this.comboBadgeText = this.add
      .text(0, 0, 'x1', {
        fontFamily: FONT_FAMILY,
        fontSize: '7px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(0.5);
    this.comboBadgeContainer.add([this.comboBadgeBg, this.comboBadgeText]);
    this.redrawComboBadge(1);

    // Compact carved-wood Sound & Pause buttons beside the top-right plaque
    this.soundButton = createWoodButton(this, {
      x: 434,
      y: 20,
      width: 28,
      height: 24,
      label: audioSystem.isMuted() ? 'OFF' : 'SFX',
      fontSize: 6,
      variant: 'wood',
      depth: 22,
      silent: true,
      onClick: () => this.handleToggleMute(),
    });

    this.pauseButton = createWoodButton(this, {
      x: 463,
      y: 20,
      width: 24,
      height: 24,
      label: 'II',
      fontSize: 7,
      variant: 'wood',
      depth: 22,
      onClick: () => this.togglePause(),
    });

    // Dash cooldown bar under the player
    this.dashBarBg = this.add.graphics().setDepth(18);
    this.dashBarFill = this.add.graphics().setDepth(19);

    // Bottom-right carved-wood DASH button (hidden on non-coarse desktop pointers)
    this.dashButton = createWoodButton(this, {
      x: 438,
      y: 246,
      width: 72,
      height: 26,
      label: 'DASH',
      fontSize: 8,
      variant: 'gold',
      depth: 30,
      silent: true,
      onClick: () => this.tryDash(),
    });
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    this.dashButton.container.setVisible(isCoarsePointer);
  }

  private setupBossBanner(): void {
    this.bossBannerContainer = this.add.container(NATIVE_WIDTH / 2, 50).setDepth(32);
    const panel = createWoodPanel(this, -114, -14, 228, 28, {
      fillColor: PALETTE.chiliRed,
      rivets: true,
    });
    const text = this.add
      .text(0, 0, 'AMUK! ANGRY CHEF!', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    this.bossBannerContainer.add([panel, text]);
    this.bossBannerContainer.setVisible(false);
    this.bossBannerContainer.setAlpha(0);
  }

  private setupPauseModal(): void {
    this.pauseModalContainer = this.add.container(0, 0).setDepth(45);

    const scrim = this.add.graphics();
    scrim.fillStyle(PALETTE.woodOutline, 0.58);
    scrim.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    const modalPanel = createWoodPanel(this, 140, 38, 200, 194, {
      fillColor: PALETTE.parchment,
      rivets: true,
    });

    const headerRibbon = createWoodPanel(this, 162, 48, 156, 26, {
      fillColor: PALETTE.woodDark,
    });

    const headerText = this.add
      .text(NATIVE_WIDTH / 2, 61, 'PAUSED', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    const resumeBtn = createWoodButton(this, {
      x: NATIVE_WIDTH / 2,
      y: 100,
      width: 144,
      height: 26,
      label: 'RESUME',
      fontSize: 8,
      variant: 'pandan',
      onClick: () => this.setPaused(false),
    });

    const restartBtn = createWoodButton(this, {
      x: NATIVE_WIDTH / 2,
      y: 132,
      width: 144,
      height: 26,
      label: 'RESTART',
      fontSize: 8,
      variant: 'gold',
      onClick: () => {
        this.setPaused(false);
        this.scene.restart({ mode: this.mode });
      },
    });

    this.pauseSoundButton = createWoodButton(this, {
      x: NATIVE_WIDTH / 2,
      y: 164,
      width: 144,
      height: 26,
      label: audioSystem.isMuted() ? 'SOUND: OFF' : 'SOUND: ON',
      fontSize: 8,
      variant: 'wood',
      silent: true,
      onClick: () => this.handleToggleMute(),
    });

    const titleBtn = createWoodButton(this, {
      x: NATIVE_WIDTH / 2,
      y: 196,
      width: 144,
      height: 26,
      label: 'TITLE',
      fontSize: 8,
      variant: 'wood',
      onClick: () => {
        this.setPaused(false);
        this.scene.start('TitleScene');
      },
    });

    this.pauseModalContainer.add([
      scrim,
      modalPanel,
      headerRibbon,
      headerText,
      resumeBtn.container,
      restartBtn.container,
      this.pauseSoundButton.container,
      titleBtn.container,
    ]);
    this.pauseModalContainer.setVisible(false);
  }

  private setupInput(): void {
    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.cursors = keyboard.createCursorKeys();
      this.keyA = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyD = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keySpace = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyShift = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
      this.keyP = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
      this.keyEsc = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

      this.keySpace.on('down', () => {
        audioSystem.unlock();
        if (!this.isPaused) {
          this.tryDash();
        }
      });
      this.keyShift.on('down', () => {
        audioSystem.unlock();
        if (!this.isPaused) {
          this.tryDash();
        }
      });
      this.keyP.on('down', () => {
        audioSystem.unlock();
        this.togglePause();
      });
      this.keyEsc.on('down', () => {
        audioSystem.unlock();
        this.togglePause();
      });
    }

    this.input.on(
      'pointerdown',
      (pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
        audioSystem.unlock();
        if (pointer.wasTouch) {
          this.dashButton.container.setVisible(true);
        }
        if (this.isPaused || currentlyOver.length > 0) {
          return;
        }
        this.pointerDragActive = true;
        this.pointerTargetX = Phaser.Math.Clamp(pointer.x, PLAYER_MIN_X, PLAYER_MAX_X);
      },
    );

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.isPaused || !pointer.isDown || !this.pointerDragActive) {
        return;
      }
      this.pointerTargetX = Phaser.Math.Clamp(pointer.x, PLAYER_MIN_X, PLAYER_MAX_X);
    });

    this.input.on('pointerup', () => {
      this.pointerDragActive = false;
    });
  }

  private togglePause(): void {
    if (this.isEnding) {
      return;
    }
    this.setPaused(!this.isPaused);
  }

  private setPaused(paused: boolean): void {
    if (this.isPaused === paused) {
      return;
    }
    this.isPaused = paused;
    this.pointerDragActive = false;
    this.pauseModalContainer.setVisible(paused);
    this.pauseButton.setLabel(paused ? '>' : 'II');

    if (paused) {
      this.physics.world.pause();
      this.tweens.pauseAll();
      audioSystem.setPaused(true);
    } else {
      this.physics.world.resume();
      this.tweens.resumeAll();
      audioSystem.setPaused(false);
    }

    this.publishDebugState();
  }

  private handleToggleMute(): void {
    const muted = audioSystem.toggleMute();
    this.soundButton.setLabel(muted ? 'OFF' : 'SFX');
    this.pauseSoundButton.setLabel(muted ? 'SOUND: OFF' : 'SOUND: ON');
    this.publishDebugState();
  }

  private updateBossEvent(dt: number): void {
    const elapsedSec = this.elapsedMs / 1000;
    const tick = this.bossSystem.update(dt, elapsedSec);

    if (tick.stateChanged) {
      if (tick.state === 'telegraph') {
        this.onBossTelegraphStart();
      } else if (tick.previousState === 'barrage' && (tick.state === 'cooldown' || tick.state === 'idle')) {
        this.onBossBarrageEnd();
      }
    }

    // Spawn planned rapid barrage throws
    for (const plan of tick.throwsToSpawn) {
      this.spawnBossThrow(plan, elapsedSec);
    }

    // Furious steam puffs while Boss is enraged
    if (this.bossSystem.isActive && Math.random() < 0.24) {
      this.spawnChefSteamPuff();
    }
  }

  private onBossTelegraphStart(): void {
    audioSystem.playBossWarning();
    audioSystem.setBossTempo(true);
    this.cameras.main.shake(220, 0.005);

    this.chef.play('chef-angry');
    this.chef.setTint(0xffb4a2);

    this.tweens.killTweensOf(this.bossBannerContainer);
    this.bossBannerContainer.setVisible(true);
    this.bossBannerContainer.setAlpha(1);
    this.bossBannerContainer.setY(40);
    this.bossBannerContainer.setScale(0.85);
    this.tweens.add({
      targets: this.bossBannerContainer,
      y: 52,
      scale: 1,
      duration: 180,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (this.bossSystem.isActive) {
          this.tweens.add({
            targets: this.bossBannerContainer,
            scale: 1.04,
            duration: 240,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      },
    });
  }

  private onBossBarrageEnd(): void {
    audioSystem.setBossTempo(false);
    this.chef.clearTint();
    this.chef.play('chef-walk');
    this.nextThrowAtMs = this.elapsedMs + 700;

    this.tweens.killTweensOf(this.bossBannerContainer);
    this.tweens.add({
      targets: this.bossBannerContainer,
      alpha: 0,
      y: 42,
      duration: 220,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.bossBannerContainer.setVisible(false);
      },
    });
  }

  private spawnBossThrow(plan: BossThrowPlan, elapsedSec: number): void {
    this.cameras.main.shake(70, 0.003);

    if (plan.isTehTarik) {
      this.spawnTehTarik(plan.targetX);
      return;
    }

    const def: FoodDefinition = plan.isBomb
      ? MAMAK_HAZARD
      : MAMAK_FOODS[Phaser.Math.Between(0, MAMAK_FOODS.length - 1)];

    this.spawnParabolicItem(def, elapsedSec, plan.targetX, 1.08);
  }

  private updateChef(dt: number): void {
    const elapsedSec = this.elapsedMs / 1000;
    const isBossActive = this.bossSystem.isActive;
    const chefSpeed = isBossActive ? 95 : 62 + Math.min(48, elapsedSec * 0.45);
    this.chefBaseX += this.chefDir * chefSpeed * (dt / 1000);

    if (this.chefBaseX <= CHEF_MIN_X) {
      this.chefBaseX = CHEF_MIN_X;
      this.chefDir = 1;
    } else if (this.chefBaseX >= CHEF_MAX_X) {
      this.chefBaseX = CHEF_MAX_X;
      this.chefDir = -1;
    }

    const shakeOffset = isBossActive ? Math.sin(this.elapsedMs * 0.09) * 3 : 0;
    this.chef.x = Math.round(this.chefBaseX + shakeOffset);
    this.chef.setFlipX(this.chefDir < 0);

    if (isBossActive) {
      if (this.chef.anims.currentAnim?.key !== 'chef-angry') {
        this.chef.play('chef-angry');
      }
    } else if (this.elapsedMs >= this.chefThrowAnimUntil) {
      if (this.chef.anims.currentAnim?.key !== 'chef-walk') {
        this.chef.play('chef-walk');
      }
    }
  }

  private updatePlayer(dt: number): void {
    const dtSec = dt / 1000;
    const isDashing = this.elapsedMs < this.dashEndTime;

    let moveDir = 0;
    const leftDown = this.cursors?.left.isDown || this.keyA?.isDown;
    const rightDown = this.cursors?.right.isDown || this.keyD?.isDown;

    if (leftDown && !rightDown) {
      moveDir = -1;
      this.pointerDragActive = false;
    } else if (rightDown && !leftDown) {
      moveDir = 1;
      this.pointerDragActive = false;
    }

    if (isDashing) {
      this.player.x += this.facingDir * DASH_SPEED * dtSec;
      this.spawnDashDust();
    } else if (moveDir !== 0) {
      this.facingDir = moveDir;
      this.player.x += moveDir * PLAYER_SPEED * dtSec;
    } else if (this.pointerDragActive) {
      const diff = this.pointerTargetX - this.player.x;
      if (Math.abs(diff) > 2) {
        this.facingDir = diff > 0 ? 1 : -1;
        const maxStep = PLAYER_SPEED * 1.45 * dtSec;
        this.player.x += Phaser.Math.Clamp(diff, -maxStep, maxStep);
        moveDir = this.facingDir;
      }
    }

    this.player.x = Phaser.Math.Clamp(this.player.x, PLAYER_MIN_X, PLAYER_MAX_X);
    this.player.y = PLAYER_Y;
    this.player.setFlipX(this.facingDir < 0);

    // Animation priority: hurt > dash > run > idle
    if (this.elapsedMs < this.hurtAnimUntil) {
      if (this.player.anims.currentAnim?.key !== 'customer-hurt') {
        this.player.play('customer-hurt');
      }
    } else if (isDashing) {
      if (this.player.anims.currentAnim?.key !== 'customer-dash') {
        this.player.play('customer-dash');
      }
    } else if (moveDir !== 0) {
      if (this.player.anims.currentAnim?.key !== 'customer-run') {
        this.player.play('customer-run');
      }
    } else {
      if (this.player.anims.currentAnim?.key !== 'customer-idle') {
        this.player.play('customer-idle');
      }
    }

    // Invulnerability blink
    if (this.elapsedMs < this.invulnUntil) {
      const blinkOn = Math.floor(this.elapsedMs / 80) % 2 === 0;
      this.player.setAlpha(blinkOn ? 0.35 : 1);
    } else {
      this.player.setAlpha(1);
    }
  }

  private tryDash(): void {
    if (this.isEnding || this.isPaused) {
      return;
    }
    if (this.elapsedMs < this.dashCooldownUntil) {
      return;
    }

    const leftDown = this.cursors?.left.isDown || this.keyA?.isDown;
    const rightDown = this.cursors?.right.isDown || this.keyD?.isDown;
    if (leftDown && !rightDown) {
      this.facingDir = -1;
    } else if (rightDown && !leftDown) {
      this.facingDir = 1;
    } else if (this.pointerDragActive) {
      const diff = this.pointerTargetX - this.player.x;
      if (Math.abs(diff) > 4) {
        this.facingDir = diff > 0 ? 1 : -1;
      }
    }

    this.dashEndTime = this.elapsedMs + DASH_DURATION_MS;
    this.dashCooldownUntil = this.elapsedMs + DASH_COOLDOWN_MS;
    this.player.play('customer-dash');
    audioSystem.playDash();

    this.tweens.killTweensOf(this.player);
    this.player.setScale(1, 1);
    this.tweens.add({
      targets: this.player,
      scaleX: 1.24,
      scaleY: 0.82,
      duration: 85,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private updateSpawning(): void {
    // Suppress normal random throws while Boss telegraph/barrage is active
    if (this.bossSystem.isActive) {
      return;
    }

    // Periodic Teh Tarik curved bonus spawn
    if (this.elapsedMs >= this.nextTehTarikAtMs) {
      this.spawnTehTarik(this.chef.x);
      this.nextTehTarikAtMs = this.elapsedMs + getNextTehTarikDelayMs(false);
    }

    if (this.elapsedMs < this.nextThrowAtMs) {
      return;
    }

    const elapsedSec = this.elapsedMs / 1000;
    this.spawnNormalItem(elapsedSec);
    const interval = getThrowIntervalMs(elapsedSec, this.mode);
    const jitter = Phaser.Math.Between(-90, 90);
    this.nextThrowAtMs = this.elapsedMs + Math.max(360, interval + jitter);
  }

  private spawnNormalItem(elapsedSec: number): void {
    this.chef.play('chef-throw');
    this.chefThrowAnimUntil = this.elapsedMs + 220;

    const isBomb = Math.random() < getBombChance(elapsedSec, this.mode);
    const def: FoodDefinition = isBomb
      ? MAMAK_HAZARD
      : MAMAK_FOODS[Phaser.Math.Between(0, MAMAK_FOODS.length - 1)];

    const spread = getHorizontalSpread(elapsedSec, this.mode);
    const targetX = Phaser.Math.Clamp(
      this.chef.x + Phaser.Math.Between(-spread, spread),
      56,
      424,
    );

    this.spawnParabolicItem(def, elapsedSec, targetX, 1);
  }

  private spawnParabolicItem(
    def: FoodDefinition,
    elapsedSec: number,
    targetX: number,
    speedScale: number,
  ): void {
    const sprite = this.itemsGroup.create(
      Math.round(this.chef.x),
      THROW_ORIGIN_Y,
      def.key,
    ) as Phaser.Physics.Arcade.Sprite;

    sprite.setDepth(8);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(20, 20);
    body.setOffset(4, 4);

    const gravityY = getGravityY(elapsedSec, this.mode) * (def.gravityScale ?? 1) * speedScale;
    const launchSpeed = getLaunchSpeed(elapsedSec, this.mode) * speedScale;
    const vy = -launchSpeed * Phaser.Math.FloatBetween(0.55, 0.85);
    const dy = PLAYER_Y - THROW_ORIGIN_Y;
    const disc = vy * vy + 2 * gravityY * dy;
    const flightTime = (-vy + Math.sqrt(Math.max(1, disc))) / gravityY;
    const vx = (targetX - this.chef.x) / Math.max(0.35, flightTime);

    body.setGravityY(gravityY);
    body.setVelocity(vx, vy);

    const itemData: FallingItemData = {
      def,
      spinSpeed: Phaser.Math.FloatBetween(-140, 140),
      ageSec: 0,
    };
    sprite.setData('itemData', itemData);
  }

  private spawnTehTarik(originX: number): void {
    if (!this.bossSystem.isActive) {
      this.chef.play('chef-throw');
      this.chefThrowAnimUntil = this.elapsedMs + 240;
    }

    const motion = createTehTarikMotionConfig(originX);
    const startX = computeCurvedX(
      motion.originX,
      0,
      motion.amplitude,
      motion.frequency,
      motion.phase,
    );

    const glow = this.add
      .circle(Math.round(startX), THROW_ORIGIN_Y, 15, PALETTE.goldAccent, 0.34)
      .setDepth(8);

    const sprite = this.itemsGroup.create(
      Math.round(startX),
      THROW_ORIGIN_Y,
      TEH_TARIK_DEF.key,
    ) as Phaser.Physics.Arcade.Sprite;

    sprite.setDepth(9);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocity(0, motion.fallSpeed);
    body.setSize(22, 22);
    body.setOffset(3, 3);

    const itemData: FallingItemData = {
      def: TEH_TARIK_DEF,
      spinSpeed: 0,
      curved: motion,
      ageSec: 0,
      glow,
    };
    sprite.setData('itemData', itemData);
  }

  private updateFallingItems(dt: number): void {
    const dtSec = dt / 1000;
    const children = this.itemsGroup.getChildren() as Phaser.Physics.Arcade.Sprite[];

    for (const item of children) {
      if (!item.active) continue;
      const data = item.getData('itemData') as FallingItemData | undefined;
      if (!data) continue;

      data.ageSec += dtSec;

      if (data.curved) {
        const nextX = computeCurvedX(
          data.curved.originX,
          data.ageSec,
          data.curved.amplitude,
          data.curved.frequency,
          data.curved.phase,
        );
        const tilt = Math.cos(data.ageSec * data.curved.frequency * Math.PI * 2 + data.curved.phase) * 14;
        item.x = nextX;
        item.angle = tilt;

        if (data.glow && data.glow.active) {
          data.glow.setPosition(Math.round(item.x), Math.round(item.y));
          data.glow.setScale(0.92 + Math.sin(data.ageSec * 10) * 0.14);
        }

        // Shimmering cream & gold froth trail
        if (Math.random() < 0.55) {
          const froth = this.add
            .image(
              item.x + Phaser.Math.Between(-5, 5),
              item.y - 6 + Phaser.Math.Between(-3, 3),
              'px',
            )
            .setTint(Math.random() < 0.55 ? 0xfff6d6 : PALETTE.goldAccent)
            .setScale(Phaser.Math.FloatBetween(1.1, 2.0))
            .setDepth(8);
          this.tweens.add({
            targets: froth,
            y: froth.y - 10,
            alpha: 0,
            duration: 280,
            onComplete: () => froth.destroy(),
          });
        }
      } else {
        item.angle += data.spinSpeed * dtSec;
      }

      // Hazard spark flicker
      if (data.def.kind === 'hazard' && Math.random() < 0.34) {
        const spark = this.add
          .image(item.x + Phaser.Math.Between(-4, 4), item.y - 10, 'px')
          .setTint(Math.random() < 0.5 ? PALETTE.goldAccent : PALETTE.chiliRed)
          .setScale(1.3)
          .setDepth(9);
        this.tweens.add({
          targets: spark,
          y: spark.y - 8,
          alpha: 0,
          duration: 180,
          onComplete: () => spark.destroy(),
        });
      }

      if (item.y >= GROUND_MISS_Y) {
        if (data.def.kind === 'food' || data.def.kind === 'bonus') {
          this.handleFoodMiss(item, data);
        } else {
          this.destroyItemWithExtras(item, data);
        }
      }
    }
  }

  private destroyItemWithExtras(
    item: Phaser.Physics.Arcade.Sprite,
    data?: FallingItemData,
  ): void {
    if (data?.glow && data.glow.active) {
      data.glow.destroy();
    }
    item.destroy();
  }

  private handleItemCatchOrHit(item: Phaser.Physics.Arcade.Sprite): void {
    if (!item.active || this.isEnding || this.isPaused) {
      return;
    }
    const data = item.getData('itemData') as FallingItemData | undefined;
    if (!data) {
      return;
    }

    if (data.def.kind === 'hazard') {
      if (this.elapsedMs < this.invulnUntil) {
        return;
      }
      this.handleBombHit(item, data);
    } else {
      this.handleFoodCatch(item, data);
    }
  }

  private handleFoodCatch(item: Phaser.Physics.Arcade.Sprite, data: FallingItemData): void {
    const x = Math.round(item.x);
    const y = Math.round(item.y);
    const def = data.def;
    const isBonus = def.kind === 'bonus';
    this.destroyItemWithExtras(item, data);

    const prevMultiplier = this.scoreSystem.multiplier;
    const result = this.scoreSystem.catchFood(def.points, def.bonusCombo);
    const tieredUp = result.multiplier > prevMultiplier;

    // Squash-and-stretch on customer catch
    this.tweens.killTweensOf(this.player);
    this.player.setScale(1, 1);
    this.tweens.add({
      targets: this.player,
      scaleX: isBonus ? 1.26 : 1.18,
      scaleY: isBonus ? 0.8 : 0.86,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });

    if (isBonus) {
      audioSystem.playTehTarik();
      this.spawnFloatingText(x, y - 12, `TARIK! +${result.pointsAdded}`, PALETTE.hex.goldAccent, 10);
      this.spawnBurst(x, y, PALETTE.goldAccent, 8);
      this.spawnBurst(x, y - 4, 0xfff6d6, 6);
    } else {
      audioSystem.playCatch(result.multiplier);
      const color =
        result.multiplier >= 3
          ? PALETTE.hex.goldAccent
          : result.multiplier >= 2
            ? '#FFE066'
            : PALETTE.hex.parchment;
      this.spawnFloatingText(x, y - 10, `+${result.pointsAdded}`, color);
      this.spawnBurst(x, y, PALETTE.goldAccent, 4);
      this.spawnBurst(x, y, PALETTE.parchment, 3);
    }

    this.syncHud(result.combo > 0, tieredUp);
  }

  private handleFoodMiss(item: Phaser.Physics.Arcade.Sprite, data: FallingItemData): void {
    const x = Math.round(item.x);
    this.destroyItemWithExtras(item, data);

    if (this.isEnding) {
      return;
    }

    // Missing food resets combo ONLY — never costs a life.
    this.scoreSystem.missFood();
    audioSystem.playMiss();
    this.spawnFloatingText(x, GROUND_MISS_Y - 12, 'MISS!', PALETTE.hex.parchmentShade, 7);
    this.syncHud(false, false);
  }

  private handleBombHit(item: Phaser.Physics.Arcade.Sprite, data: FallingItemData): void {
    const x = Math.round(item.x);
    const y = Math.round(item.y);
    this.destroyItemWithExtras(item, data);

    const result = this.scoreSystem.hitBomb();
    this.invulnUntil = this.elapsedMs + INVULN_DURATION_MS;
    this.hurtAnimUntil = this.elapsedMs + 340;
    this.player.play('customer-hurt');
    audioSystem.playBombHit();

    this.cameras.main.shake(180, 0.01);
    this.spawnFloatingText(x, y - 12, 'BOOM! -1', PALETTE.hex.chiliRed, 8);
    this.spawnBurst(x, y, PALETTE.chiliRed, 7);
    this.spawnBurst(x, y, 0xff8c24, 6);
    this.syncHud(false, false);

    if (result.isGameOver) {
      this.endRun();
    }
  }

  private endRun(): void {
    if (this.isEnding) {
      return;
    }
    this.isEnding = true;
    audioSystem.setBossTempo(false);

    const elapsedSeconds = this.elapsedMs / 1000;
    const score = this.scoreSystem.score;
    const { bestScore, isNewBest } = storageSystem.recordScore(this.mode, score);

    let newlyUnlockedPasarMalam = false;
    if (this.mode === 'mamak' && shouldUnlockPasarMalam(score, elapsedSeconds)) {
      newlyUnlockedPasarMalam = storageSystem.unlockPasarMalam();
    }

    const summary: RunSummary = {
      mode: this.mode,
      score,
      bestScore,
      isNewBest,
      maxCombo: this.scoreSystem.maxCombo,
      elapsedSeconds,
      pasarMalamUnlocked: storageSystem.isPasarMalamUnlocked(),
      newlyUnlockedPasarMalam,
    };

    this.time.delayedCall(480, () => {
      this.scene.start('GameOverScene', summary);
    });
  }

  private redrawComboBadge(mult: number): void {
    this.comboBadgeBg.clear();
    const fillColor =
      mult >= 5
        ? PALETTE.chiliRed
        : mult >= 3
          ? 0xff9224
          : mult >= 2
            ? PALETTE.goldAccent
            : PALETTE.parchmentShade;

    drawStarburstBadge(this.comboBadgeBg, 0, 0, 12, fillColor, PALETTE.woodOutline);
    this.comboBadgeText.setText(`x${mult}`);
    this.comboBadgeText.setColor(
      mult >= 5 ? PALETTE.hex.goldAccent : PALETTE.hex.woodOutline,
    );
  }

  private syncHud(pulseCombo = false, tieredUp = false): void {
    const lives = this.scoreSystem.lives;
    for (let i = 0; i < this.heartSprites.length; i++) {
      const active = i < lives;
      this.heartSprites[i].setAlpha(active ? 1 : 0.25);
      this.heartSprites[i].setTint(active ? 0xffffff : PALETTE.woodOutline);
    }

    this.scoreText.setText(String(this.scoreSystem.score).padStart(5, '0'));

    const mult = this.scoreSystem.multiplier;
    if (mult !== this.lastMultiplier) {
      this.redrawComboBadge(mult);
      this.lastMultiplier = mult;
    }

    if (pulseCombo || tieredUp) {
      this.tweens.killTweensOf(this.comboBadgeContainer);
      this.comboBadgeContainer.setScale(1);
      this.tweens.add({
        targets: this.comboBadgeContainer,
        scale: tieredUp ? 1.42 : 1.18,
        duration: tieredUp ? 130 : 85,
        yoyo: true,
        ease: 'Back.easeOut',
      });
    }
  }

  private updateDashBar(): void {
    const remaining = Math.max(0, this.dashCooldownUntil - this.elapsedMs);
    const ratio = 1 - remaining / DASH_COOLDOWN_MS;
    const ready = remaining <= 0;

    this.dashButton.setEnabled(ready && !this.isEnding && !this.isPaused);

    const barW = 28;
    const barH = 4;
    const bx = Math.round(this.player.x - barW / 2);
    const by = PLAYER_Y + 26;

    this.dashBarBg.clear();
    this.dashBarFill.clear();

    this.dashBarBg.fillStyle(PALETTE.woodOutline, 0.85);
    this.dashBarBg.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    this.dashBarBg.fillStyle(PALETTE.woodDark, 1);
    this.dashBarBg.fillRect(bx, by, barW, barH);

    this.dashBarFill.fillStyle(ready ? PALETTE.goldAccent : PALETTE.woodLight, 1);
    this.dashBarFill.fillRect(bx, by, Math.round(barW * Phaser.Math.Clamp(ratio, 0, 1)), barH);
  }

  private spawnChefSteamPuff(): void {
    const puff = this.add
      .image(
        this.chef.x + Phaser.Math.Between(-16, 16),
        CHEF_Y - 26 + Phaser.Math.Between(-4, 4),
        'px',
      )
      .setTint(0xffffff)
      .setScale(Phaser.Math.FloatBetween(1.8, 2.8))
      .setAlpha(0.85)
      .setDepth(6);
    this.tweens.add({
      targets: puff,
      y: puff.y - 16,
      x: puff.x + Phaser.Math.Between(-6, 6),
      alpha: 0,
      scale: 0.8,
      duration: 320,
      ease: 'Quad.easeOut',
      onComplete: () => puff.destroy(),
    });
  }

  private spawnFloatingText(
    x: number,
    y: number,
    message: string,
    color: string,
    fontSize = 9,
  ): void {
    const clampedX = Phaser.Math.Clamp(x, 42, NATIVE_WIDTH - 42);
    const txt = this.add
      .text(clampedX, y, message, {
        fontFamily: FONT_FAMILY,
        fontSize: `${fontSize}px`,
        color,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(28);

    this.tweens.add({
      targets: txt,
      y: y - 22,
      alpha: 0,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private spawnBurst(x: number, y: number, tint: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.add.image(x, y, 'px').setTint(tint).setScale(1.6).setDepth(22);
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.3, 0.3);
      const dist = Phaser.Math.Between(10, 24);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        duration: 280,
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  private spawnDashDust(): void {
    if (Math.random() > 0.48) {
      return;
    }
    const dust = this.add
      .image(this.player.x - this.facingDir * 14, PLAYER_Y + 18, 'px')
      .setTint(PALETTE.parchment)
      .setScale(2)
      .setDepth(9);
    this.tweens.add({
      targets: dust,
      x: dust.x - this.facingDir * 10,
      y: dust.y - 4,
      alpha: 0,
      duration: 200,
      onComplete: () => dust.destroy(),
    });
  }

  private publishDebugState(): void {
    setDebugState({
      scene: 'GameScene',
      mode: this.mode,
      score: this.scoreSystem.score,
      combo: this.scoreSystem.combo,
      multiplier: this.scoreSystem.multiplier,
      maxCombo: this.scoreSystem.maxCombo,
      lives: this.scoreSystem.lives,
      elapsedSeconds: Number((this.elapsedMs / 1000).toFixed(2)),
      playerX: Math.round(this.player.x),
      dashReady: this.elapsedMs >= this.dashCooldownUntil,
      activeItems: this.itemsGroup.countActive(true),
      paused: this.isPaused,
      bossState: this.bossSystem.state,
      muted: audioSystem.isMuted(),
    });
  }
}
