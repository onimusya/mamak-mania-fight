import Phaser from 'phaser';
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
  FONT_FAMILY,
  type FoodDefinition,
  formatTimeMMSS,
  type GameMode,
  MAMAK_FOODS,
  MAMAK_HAZARD,
  PALETTE,
  type RunSummary,
  setDebugState,
} from '../types/game';
import { createWoodButton, createWoodPanel, type WoodButtonHandle } from '../ui/WoodPanel';

interface FallingItemData {
  def: FoodDefinition;
  spinSpeed: number;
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

  private chef!: Phaser.GameObjects.Sprite;
  private chefDir = 1;
  private chefThrowAnimUntil = 0;

  private player!: Phaser.Physics.Arcade.Sprite;
  private facingDir = 1;
  private dashEndTime = 0;
  private dashCooldownUntil = 0;
  private invulnUntil = 0;
  private hurtAnimUntil = 0;
  private isEnding = false;

  private elapsedMs = 0;
  private nextThrowAtMs = 650;

  private itemsGroup!: Phaser.Physics.Arcade.Group;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private pointerDragActive = false;
  private pointerTargetX = 240;

  // HUD
  private heartSprites: Phaser.GameObjects.Image[] = [];
  private timerText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private dashBarBg!: Phaser.GameObjects.Graphics;
  private dashBarFill!: Phaser.GameObjects.Graphics;
  private dashButton!: WoodButtonHandle;

  constructor() {
    super('GameScene');
  }

  init(data?: { mode?: GameMode }): void {
    this.mode = data?.mode ?? 'mamak';
  }

  create(): void {
    this.scoreSystem = new ScoreSystem(3);
    this.elapsedMs = 0;
    this.nextThrowAtMs = 650;
    this.chefDir = 1;
    this.chefThrowAnimUntil = 0;
    this.facingDir = 1;
    this.dashEndTime = 0;
    this.dashCooldownUntil = 0;
    this.invulnUntil = 0;
    this.hurtAnimUntil = 0;
    this.isEnding = false;
    this.pointerDragActive = false;
    this.pointerTargetX = 240;
    this.heartSprites = [];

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
    this.setupInput();
    this.syncHud();
    this.publishDebugState();
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50);

    if (!this.isEnding) {
      this.elapsedMs += dt;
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
    // Top-left carved-wood plaque: 3 hearts + MM:SS timer
    createWoodPanel(this, 6, 6, 134, 28, {
      fillColor: PALETTE.parchment,
    }).setDepth(20);

    for (let i = 0; i < 3; i++) {
      const heart = this.add
        .image(24 + i * 18, 20, 'heart')
        .setDisplaySize(16, 16)
        .setDepth(21);
      this.heartSprites.push(heart);
    }

    this.timerText = this.add
      .text(129, 20, '00:00', {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(1, 0.5)
      .setDepth(21);

    // Top-right carved-wood plaque: Score + Combo badge
    createWoodPanel(this, 324, 6, 150, 28, {
      fillColor: PALETTE.parchment,
    }).setDepth(20);

    this.scoreText = this.add
      .text(335, 20, '0', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(0, 0.5)
      .setDepth(21);

    this.comboText = this.add
      .text(463, 20, 'x1', {
        fontFamily: FONT_FAMILY,
        fontSize: '9px',
        color: PALETTE.hex.woodDark,
      })
      .setOrigin(1, 0.5)
      .setDepth(21);

    // Dash cooldown bar under the player
    this.dashBarBg = this.add.graphics().setDepth(18);
    this.dashBarFill = this.add.graphics().setDepth(19);

    // Bottom-right carved-wood DASH button (shown on touch devices or after touch input)
    this.dashButton = createWoodButton(this, {
      x: 438,
      y: 246,
      width: 72,
      height: 26,
      label: 'DASH',
      fontSize: 8,
      variant: 'gold',
      depth: 30,
      onClick: () => this.tryDash(),
    });
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    this.dashButton.container.setVisible(isCoarsePointer);
  }

  private setupInput(): void {
    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.cursors = keyboard.createCursorKeys();
      this.keyA = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyD = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keySpace = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyShift = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);

      this.keySpace.on('down', () => this.tryDash());
      this.keyShift.on('down', () => this.tryDash());
    }

    this.input.on(
      'pointerdown',
      (pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
        if (pointer.wasTouch) {
          this.dashButton.container.setVisible(true);
        }
        if (currentlyOver.length > 0) {
          return;
        }
        this.pointerDragActive = true;
        this.pointerTargetX = Phaser.Math.Clamp(pointer.x, PLAYER_MIN_X, PLAYER_MAX_X);
      },
    );

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown || !this.pointerDragActive) {
        return;
      }
      this.pointerTargetX = Phaser.Math.Clamp(pointer.x, PLAYER_MIN_X, PLAYER_MAX_X);
    });

    this.input.on('pointerup', () => {
      this.pointerDragActive = false;
    });
  }

  private updateChef(dt: number): void {
    const elapsedSec = this.elapsedMs / 1000;
    const chefSpeed = 62 + Math.min(48, elapsedSec * 0.45);
    this.chef.x += this.chefDir * chefSpeed * (dt / 1000);

    if (this.chef.x <= CHEF_MIN_X) {
      this.chef.x = CHEF_MIN_X;
      this.chefDir = 1;
    } else if (this.chef.x >= CHEF_MAX_X) {
      this.chef.x = CHEF_MAX_X;
      this.chefDir = -1;
    }

    this.chef.setFlipX(this.chefDir < 0);

    if (this.elapsedMs >= this.chefThrowAnimUntil) {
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
    if (this.isEnding) {
      return;
    }
    if (this.elapsedMs < this.dashCooldownUntil) {
      return;
    }

    // Choose dash direction from current input or last facing direction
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

    this.tweens.add({
      targets: this.player,
      scaleX: 1.2,
      scaleY: 0.85,
      duration: 80,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private updateSpawning(): void {
    if (this.elapsedMs < this.nextThrowAtMs) {
      return;
    }

    const elapsedSec = this.elapsedMs / 1000;
    this.spawnItem(elapsedSec);
    const interval = getThrowIntervalMs(elapsedSec, this.mode);
    const jitter = Phaser.Math.Between(-90, 90);
    this.nextThrowAtMs = this.elapsedMs + Math.max(360, interval + jitter);
  }

  private spawnItem(elapsedSec: number): void {
    // Chef toss telegraph animation
    this.chef.play('chef-throw');
    this.chefThrowAnimUntil = this.elapsedMs + 220;

    const isBomb = Math.random() < getBombChance(elapsedSec, this.mode);
    const def: FoodDefinition = isBomb
      ? MAMAK_HAZARD
      : MAMAK_FOODS[Phaser.Math.Between(0, MAMAK_FOODS.length - 1)];

    const sprite = this.itemsGroup.create(
      Math.round(this.chef.x),
      THROW_ORIGIN_Y,
      def.key,
    ) as Phaser.Physics.Arcade.Sprite;

    sprite.setDepth(8);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(20, 20);
    body.setOffset(4, 4);

    const gravityY = getGravityY(elapsedSec, this.mode) * (def.gravityScale ?? 1);
    const launchSpeed = getLaunchSpeed(elapsedSec, this.mode);
    const spread = getHorizontalSpread(elapsedSec, this.mode);

    const targetX = Phaser.Math.Clamp(
      this.chef.x + Phaser.Math.Between(-spread, spread),
      56,
      424,
    );
    const vy = -launchSpeed * Phaser.Math.FloatBetween(0.55, 0.85);
    const dy = PLAYER_Y - THROW_ORIGIN_Y;
    // Solve 0.5 * g * t^2 + vy * t - dy = 0 for positive t
    const disc = vy * vy + 2 * gravityY * dy;
    const flightTime = (-vy + Math.sqrt(Math.max(1, disc))) / gravityY;
    const vx = (targetX - this.chef.x) / Math.max(0.35, flightTime);

    body.setGravityY(gravityY);
    body.setVelocity(vx, vy);

    const itemData: FallingItemData = {
      def,
      spinSpeed: Phaser.Math.FloatBetween(-140, 140),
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

      item.angle += data.spinSpeed * dtSec;

      // Hazard spark flicker
      if (data.def.kind === 'hazard' && Math.random() < 0.28) {
        const spark = this.add
          .image(item.x + Phaser.Math.Between(-4, 4), item.y - 10, 'px')
          .setTint(Math.random() < 0.5 ? PALETTE.goldAccent : PALETTE.chiliRed)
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
          this.handleFoodMiss(item);
        } else {
          item.destroy();
        }
      }
    }
  }

  private handleItemCatchOrHit(item: Phaser.Physics.Arcade.Sprite): void {
    if (!item.active || this.isEnding) {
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
      this.handleBombHit(item);
    } else {
      this.handleFoodCatch(item, data.def);
    }
  }

  private handleFoodCatch(item: Phaser.Physics.Arcade.Sprite, def: FoodDefinition): void {
    const x = Math.round(item.x);
    const y = Math.round(item.y);
    item.destroy();

    const result = this.scoreSystem.catchFood(def.points, def.bonusCombo);

    // Squash-and-stretch on customer catch
    this.tweens.killTweensOf(this.player);
    this.player.setScale(1, 1);
    this.tweens.add({
      targets: this.player,
      scaleX: 1.18,
      scaleY: 0.86,
      duration: 85,
      yoyo: true,
      ease: 'Quad.easeOut',
    });

    const color =
      result.multiplier >= 3
        ? PALETTE.hex.goldAccent
        : result.multiplier >= 2
          ? '#FFE066'
          : PALETTE.hex.parchment;
    this.spawnFloatingText(x, y - 10, `+${result.pointsAdded}`, color);
    this.spawnBurst(x, y, PALETTE.goldAccent, 5);

    this.syncHud(result.multiplier > 1);
  }

  private handleFoodMiss(item: Phaser.Physics.Arcade.Sprite): void {
    const x = Math.round(item.x);
    item.destroy();

    if (this.isEnding) {
      return;
    }

    // Missing food resets combo ONLY — never costs a life.
    this.scoreSystem.missFood();
    this.spawnFloatingText(x, GROUND_MISS_Y - 12, 'MISS!', PALETTE.hex.parchmentShade, 7);
    this.syncHud(false);
  }

  private handleBombHit(item: Phaser.Physics.Arcade.Sprite): void {
    const x = Math.round(item.x);
    const y = Math.round(item.y);
    item.destroy();

    const result = this.scoreSystem.hitBomb();
    this.invulnUntil = this.elapsedMs + INVULN_DURATION_MS;
    this.hurtAnimUntil = this.elapsedMs + 340;
    this.player.play('customer-hurt');

    this.cameras.main.shake(160, 0.009);
    this.spawnFloatingText(x, y - 12, 'BOOM! -1', PALETTE.hex.chiliRed, 8);
    this.spawnBurst(x, y, PALETTE.chiliRed, 8);
    this.syncHud(false);

    if (result.isGameOver) {
      this.endRun();
    }
  }

  private endRun(): void {
    if (this.isEnding) {
      return;
    }
    this.isEnding = true;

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

  private syncHud(pulseCombo = false): void {
    const lives = this.scoreSystem.lives;
    for (let i = 0; i < this.heartSprites.length; i++) {
      const active = i < lives;
      this.heartSprites[i].setAlpha(active ? 1 : 0.25);
      this.heartSprites[i].setTint(active ? 0xffffff : PALETTE.woodOutline);
    }

    this.scoreText.setText(`${this.scoreSystem.score}`);

    const mult = this.scoreSystem.multiplier;
    const combo = this.scoreSystem.combo;
    this.comboText.setText(combo > 0 ? `x${mult} (${combo})` : 'x1');
    this.comboText.setColor(
      mult >= 3
        ? PALETTE.hex.chiliRed
        : mult >= 2
          ? PALETTE.hex.pandanGreen
          : PALETTE.hex.woodDark,
    );

    if (pulseCombo) {
      this.tweens.killTweensOf(this.comboText);
      this.comboText.setScale(1);
      this.tweens.add({
        targets: this.comboText,
        scale: 1.25,
        duration: 90,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    }
  }

  private updateDashBar(): void {
    const remaining = Math.max(0, this.dashCooldownUntil - this.elapsedMs);
    const ratio = 1 - remaining / DASH_COOLDOWN_MS;
    const ready = remaining <= 0;

    this.dashButton.setEnabled(ready && !this.isEnding);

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

  private spawnFloatingText(
    x: number,
    y: number,
    message: string,
    color: string,
    fontSize = 9,
  ): void {
    const txt = this.add
      .text(x, y, message, {
        fontFamily: FONT_FAMILY,
        fontSize: `${fontSize}px`,
        color,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(25);

    this.tweens.add({
      targets: txt,
      y: y - 20,
      alpha: 0,
      duration: 580,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private spawnBurst(x: number, y: number, tint: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.add.image(x, y, 'px').setTint(tint).setScale(1.5).setDepth(22);
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.3, 0.3);
      const dist = Phaser.Math.Between(10, 22);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        duration: 260,
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  private spawnDashDust(): void {
    if (Math.random() > 0.45) {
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
    });
  }
}
