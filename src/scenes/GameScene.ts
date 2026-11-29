import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import { BossSystem, type BossThrowPlan } from '../systems/BossSystem';
import { type CharacterDef, type CharacterId, getCharacterDef } from '../systems/CharacterSystem';
import {
  getBombChance,
  getGravityY,
  getHorizontalSpread,
  getLaunchSpeed,
  getThrowIntervalMs,
} from '../systems/DifficultySystem';
import { DirtSystem } from '../systems/DirtSystem';
import {
  type ChefKey,
  getLevelConfig,
  getRestaurantForModeAndLevel,
  getXpProgressForTotal,
  XP_REWARDS,
} from '../systems/LevelSystem';
import {
  canSpawnBigPlate,
  canSpawnKopiO,
  canSpawnMiloDino,
  canSpawnSlowTime,
  MAGNET_PULL_RADIUS,
  PowerUpSystem,
} from '../systems/PowerUpSystem';
import { type AchievementDef, evaluateNewBadges } from '../systems/ProgressionSystem';
import { ScoreSystem } from '../systems/ScoreSystem';
import { shouldUnlockPasarMalam, storageSystem } from '../systems/StorageSystem';
import {
  computeCurvedX,
  createTehTarikMotionConfig,
  getNextTehTarikDelayMs,
  TEH_TARIK_DEF,
  type TehTarikMotionConfig,
} from '../systems/TehTarikSystem';
import { type VipOrder, VipOrderSystem } from '../systems/VipOrderSystem';
import { isPortraitDeckVisible, virtualInput } from '../systems/VirtualInput';
import { WeatherSystem } from '../systems/WeatherSystem';
import {
  BIG_PLATE_DEF,
  BROOM_DEF,
  DURIAN_DEF,
  FONT_FAMILY,
  type FoodDefinition,
  formatTimeMMSS,
  type GameMode,
  getFoodsForModeAndLevel,
  getHazardsForModeAndLevel,
  KOPI_O_DEF,
  MILO_DINO_DEF,
  MOP_BUCKET_DEF,
  NATIVE_HEIGHT,
  NATIVE_WIDTH,
  PALETTE,
  type RunSummary,
  setDebugState,
  SLOW_TIME_DEF,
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
  bouncesLeft?: number;
}

interface RainStreak {
  x: number;
  y: number;
  len: number;
  speed: number;
}

const CHEF_MIN_X = 110;
const CHEF_MAX_X = 370;
const MAMAK_CHEF_Y = 98;
const MAMAK_THROW_ORIGIN_Y = 108;

const PASAR_FAIRY_LIGHTS: ReadonlyArray<[number, number]> = [
  [18, 56], [42, 48], [74, 34], [108, 18], [142, 22], [174, 14],
  [208, 20], [240, 24], [272, 20], [306, 14], [338, 22], [372, 18],
  [406, 34], [438, 48], [462, 56],
  [76, 57], [134, 57], [192, 57], [288, 57], [346, 57], [404, 57],
];

const PLAYER_MIN_X = 36;
const PLAYER_MAX_X = 444;
const PLAYER_Y = 232;
const PLAYER_SPEED = 185;
const DASH_SPEED = 430;
const DASH_DURATION_MS = 160;
const DASH_COOLDOWN_MS = 1100;
const TOUCH_SWIPE_DISTANCE_PX = 28;
const TOUCH_SWIPE_WINDOW_MS = 200;
const INVULN_DURATION_MS = 1200;
const GROUND_MISS_Y = 258;

export class GameScene extends Phaser.Scene {
  private mode: GameMode = 'mamak';
  private scoreSystem!: ScoreSystem;
  private bossSystem!: BossSystem;
  private powerUpSystem!: PowerUpSystem;
  private vipOrderSystem!: VipOrderSystem;
  private weatherSystem!: WeatherSystem;
  private dirtSystem!: DirtSystem;

  private bgImage!: Phaser.GameObjects.Image;
  private counterOverlay!: Phaser.GameObjects.Image;
  private pasarFairyLights: Phaser.GameObjects.Arc[] = [];
  private chef!: Phaser.GameObjects.Sprite;
  private currentLevel = 1;
  private totalXp = 0;
  private currentRestaurantName = 'MAMAK STALL';
  private activeChefKey: ChefKey = 'chef';
  private chefY = MAMAK_CHEF_Y;
  private throwOriginY = MAMAK_THROW_ORIGIN_Y;
  private chefBaseX = 240;
  private chefDir = 1;
  private chefThrowAnimUntil = 0;
  private bossVisualActive = false;
  private unlockedPasarMalamThisRun = false;

  private player!: Phaser.Physics.Arcade.Sprite;
  private characterId: CharacterId = 'customer';
  private characterDef!: CharacterDef;
  private dashCooldownMs = DASH_COOLDOWN_MS;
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
  private nextMiloDinoAtMs = 17000;
  private nextKopiOAtMs = 14000;
  private nextSlowTimeAtMs = 20000;
  private nextBigPlateAtMs = 15000;
  private nextDurianAtMs = 22000;
  private nextOyenAtMs = 24000;
  private nextCleanerAtMs = 10000;

  private oyenSprite: Phaser.GameObjects.Sprite | null = null;
  private oyenDir = 1;
  private oyenPettedThisVisit = false;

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
  private touchSwipeActive = false;
  private touchSwipeStartX = 0;
  private touchSwipeStartTime = 0;

  // HUD
  private heartSprites: Phaser.GameObjects.Image[] = [];
  private timerText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboBadgeContainer!: Phaser.GameObjects.Container;
  private comboBadgeBg!: Phaser.GameObjects.Graphics;
  private comboBadgeText!: Phaser.GameObjects.Text;
  private levelBadgeContainer!: Phaser.GameObjects.Container;
  private levelBadgeText!: Phaser.GameObjects.Text;
  private xpBarFill!: Phaser.GameObjects.Graphics;
  private xpBarPulseFill!: Phaser.GameObjects.Graphics;
  private lastRenderedXpRatio = -1;
  private soundButton!: WoodButtonHandle;
  private pauseButton!: WoodButtonHandle;
  private dashBarBg!: Phaser.GameObjects.Graphics;
  private dashBarFill!: Phaser.GameObjects.Graphics;
  private dashButton!: WoodButtonHandle;
  private mobileHintText?: Phaser.GameObjects.Text;
  private dirtBarContainer!: Phaser.GameObjects.Container;
  private dirtLabelText!: Phaser.GameObjects.Text;
  private dirtBarFill!: Phaser.GameObjects.Graphics;
  private floorGrimeOverlay!: Phaser.GameObjects.Graphics;
  private floorMesses: Phaser.GameObjects.Container[] = [];

  // Boss Warning Banner, Level-Up Banner, Power-Up / Fever Visuals & Unlock Toast
  private bossBannerContainer!: Phaser.GameObjects.Container;
  private levelUpBannerContainer!: Phaser.GameObjects.Container;
  private levelUpTitleText!: Phaser.GameObjects.Text;
  private levelUpSubText!: Phaser.GameObjects.Text;
  private unlockToastContainer!: Phaser.GameObjects.Container;
  private badgeToastContainer!: Phaser.GameObjects.Container;
  private badgeToastText!: Phaser.GameObjects.Text;
  private badgeToastQueue: AchievementDef[] = [];
  private badgeToastShowing = false;
  private magnetRingGraphics!: Phaser.GameObjects.Graphics;
  private magnetHudContainer!: Phaser.GameObjects.Container;
  private magnetHudText!: Phaser.GameObjects.Text;
  private slowTimeBorderGraphics!: Phaser.GameObjects.Graphics;
  private slowTimeHudContainer!: Phaser.GameObjects.Container;
  private slowTimeHudText!: Phaser.GameObjects.Text;
  private bigPlateGraphics!: Phaser.GameObjects.Graphics;
  private bigPlateHudContainer!: Phaser.GameObjects.Container;
  private bigPlateHudText!: Phaser.GameObjects.Text;
  private feverBorderGraphics!: Phaser.GameObjects.Graphics;
  private feverBannerContainer!: Phaser.GameObjects.Container;
  private feverBannerText!: Phaser.GameObjects.Text;

  // VIP Order Rush Slip & Monsoon Rainstorm Visuals
  private vipSlipContainer!: Phaser.GameObjects.Container;
  private vipHeaderText!: Phaser.GameObjects.Text;
  private vipItemsContainer!: Phaser.GameObjects.Container;
  private vipSlipOrderId = -1;
  private vipItemCounters: Array<{
    dishKey: string;
    text: Phaser.GameObjects.Text;
    required: number;
  }> = [];
  private rainGraphics!: Phaser.GameObjects.Graphics;
  private rainStreaks: RainStreak[] = [];
  private rainHudContainer!: Phaser.GameObjects.Container;
  private rainHudText!: Phaser.GameObjects.Text;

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
    this.powerUpSystem = new PowerUpSystem();
    this.vipOrderSystem = new VipOrderSystem();
    this.weatherSystem = new WeatherSystem();
    this.dirtSystem = new DirtSystem();
    this.elapsedMs = 0;
    this.nextThrowAtMs = 650;
    this.nextTehTarikAtMs = getNextTehTarikDelayMs(true);
    this.nextMiloDinoAtMs = Phaser.Math.Between(16000, 20000);
    this.nextKopiOAtMs = Phaser.Math.Between(13000, 17000);
    this.nextSlowTimeAtMs = Phaser.Math.Between(18000, 24000);
    this.nextBigPlateAtMs = Phaser.Math.Between(14000, 19000);
    this.nextDurianAtMs = Phaser.Math.Between(20000, 26000);
    this.nextOyenAtMs = Phaser.Math.Between(22000, 28000);
    this.nextCleanerAtMs = Phaser.Math.Between(9000, 13000);
    this.floorMesses = [];
    this.oyenSprite = null;
    this.oyenDir = 1;
    this.oyenPettedThisVisit = false;
    this.vipSlipOrderId = -1;
    this.vipItemCounters = [];
    const initialStage = getRestaurantForModeAndLevel(this.mode, 1);
    this.chefY = initialStage.chefY;
    this.throwOriginY = initialStage.throwOriginY;
    this.currentLevel = 1;
    this.totalXp = 0;
    this.currentRestaurantName = initialStage.restaurantName;
    this.lastRenderedXpRatio = -1;
    this.pasarFairyLights = [];
    this.activeChefKey = 'chef';
    this.chefBaseX = 240;
    this.chefDir = 1;
    this.chefThrowAnimUntil = 0;
    this.bossVisualActive = false;
    this.unlockedPasarMalamThisRun = false;
    this.characterId = storageSystem.getSelectedCharacter();
    this.characterDef = getCharacterDef(this.characterId);
    this.dashCooldownMs = Math.round(DASH_COOLDOWN_MS * this.characterDef.dashCooldownFactor);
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
    this.touchSwipeActive = false;
    this.touchSwipeStartX = 0;
    this.touchSwipeStartTime = 0;
    this.heartSprites = [];
    this.mobileHintText = undefined;
    this.badgeToastQueue = [];
    this.badgeToastShowing = false;

    // Ensure physics & tweens are active if coming from a paused restart
    if (this.physics?.world) {
      this.physics.world.timeScale = 1;
      this.physics.world.resume();
    }
    this.tweens.resumeAll();

    // Start upbeat 16-bit BGM & opening Malaysian voice callout
    audioSystem.setBossTempo(false);
    audioSystem.startBgm(this.mode);
    audioSystem.playVoiceOrder();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.physics?.world) {
        this.physics.world.timeScale = 1;
      }
      audioSystem.setBossTempo(false);
      audioSystem.setPaused(false);
      audioSystem.stopBgm();
    });

    // Background (480x270)
    const isPasarMalam = this.mode === 'pasar-malam';
    const bgKey = initialStage.bgKey;
    this.bgImage = this.add.image(0, 0, bgKey).setOrigin(0, 0).setDepth(0);

    // Subtle grime tint overlay on the floor that darkens gently as dirt rises (depth 3, beneath messes & player)
    this.floorGrimeOverlay = this.add.graphics().setDepth(3);

    // Twinkling warm golden fairy lights in Pasar Malam night-market mode
    if (isPasarMalam) {
      this.setupPasarFairyLights();
    }

    // Mamak Chef pacing behind the top stall counter (occluded by foreground counter slice)
    this.chef = this.add.sprite(240, this.chefY, this.activeChefKey, 0).setScale(1.15).setDepth(5);
    this.chef.play(`${this.activeChefKey}-walk`);

    // Foreground wooden counter overlay so Chef stands genuinely behind the counter
    this.counterOverlay = this.add
      .image(0, 0, bgKey)
      .setOrigin(0, 0)
      .setCrop(0, initialStage.counterCropY, NATIVE_WIDTH, initialStage.counterCropH)
      .setDepth(7);

    // Selected playable character along the tiled floor (with Hero Perk tray width)
    this.player = this.physics.add.sprite(240, PLAYER_Y, this.characterId, 0).setDepth(10);
    this.player.play(`${this.characterId}-idle`);
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    playerBody.setAllowGravity(false);
    this.syncPlayerTrayHitbox();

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
    this.setupVipOrderSlip();
    this.setupWeatherVisuals();
    this.setupBossBanner();
    this.setupLevelUpBanner();
    this.setupPowerUpVisuals();
    this.setupUnlockToast();
    this.setupBadgeToast();
    this.setupPauseModal();
    this.setupInput();
    this.syncHud();
    this.publishDebugState();

    if (this.mode === 'pasar-malam') {
      storageSystem.incrementStat('pasarMalamRuns');
      this.checkProgressionBadges();
    }
  }

  update(_time: number, delta: number): void {
    if (this.isPaused) {
      return;
    }

    const dt = Math.min(delta, 50);
    let worldTimeScale = 1;

    if (!this.isEnding) {
      this.elapsedMs += dt;
      this.addXp(XP_REWARDS.perSecond * (dt / 1000), false);
      const powerUpTick = this.powerUpSystem.update(dt);
      if (powerUpTick.feverEnded) {
        this.onSambalFeverEnd();
      }
      if (powerUpTick.bigPlateEnded) {
        this.syncPlayerTrayHitbox();
      }
      worldTimeScale = this.powerUpSystem.getWorldTimeScale();
      if (this.physics?.world) {
        this.physics.world.timeScale = 1 / worldTimeScale;
      }
      const worldDt = dt * worldTimeScale;

      this.updateVipOrder(dt);
      this.updateWeather(dt);
      this.checkLevelUp();
      this.checkPasarMalamUnlock();
      this.updateBossEvent(worldDt);
      this.updateChef(worldDt);
      this.updatePlayer(dt);
      this.updateOyen(dt);
      this.updateSpawning(dt, worldTimeScale);
    } else if (this.physics?.world) {
      this.physics.world.timeScale = 1;
    }

    this.updateFallingItems(dt, worldTimeScale);
    this.renderRainVisuals(dt);
    this.updatePowerUpVisuals();
    this.updateDirtDangerPulse();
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

    // Compact Stardew carved-wood DIRT Bar plaque directly beneath hearts/timer plaque (x:6, y:38, w:134, h:18)
    this.dirtBarContainer = this.add.container(6, 38).setDepth(20);
    const dirtPanel = createWoodPanel(this, 0, 0, 134, 18, {
      fillColor: PALETTE.parchment,
    });
    this.dirtLabelText = this.add
      .text(8, 9, 'DIRT', {
        fontFamily: FONT_FAMILY,
        fontSize: '5px',
        color: PALETTE.hex.woodDark,
      })
      .setOrigin(0, 0.5);

    const dirtTrough = this.add.graphics();
    dirtTrough.fillStyle(PALETTE.woodOutline, 1);
    dirtTrough.fillRect(42, 5, 84, 9);
    dirtTrough.fillStyle(PALETTE.parchmentShade, 1);
    dirtTrough.fillRect(43, 6, 82, 7);

    this.dirtBarFill = this.add.graphics();
    this.dirtBarContainer.add([dirtPanel, this.dirtLabelText, dirtTrough, this.dirtBarFill]);
    this.updateDirtVisuals();

    // Compact carved-wood Sound & Pause buttons just to the left of the Score plaque
    this.soundButton = createWoodButton(this, {
      x: 294,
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
      x: 324,
      y: 20,
      width: 24,
      height: 24,
      label: 'II',
      fontSize: 7,
      variant: 'wood',
      depth: 22,
      onClick: () => this.togglePause(),
    });

    // Top-right carved-wood Score plaque
    createWoodPanel(this, 342, 6, 132, 28, {
      fillColor: PALETTE.parchment,
    }).setDepth(20);

    this.scoreText = this.add
      .text(356, 20, '00000', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(0, 0.5)
      .setDepth(21);

    // Golden Starburst Combo Badge popping off the bottom-right corner of the Score plaque
    this.comboBadgeContainer = this.add.container(466, 34).setDepth(24);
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

    // Sleek Stardew carved-wood Level + XP Progress Bar plaque below Score plaque (x: 344..450, y: 46 — cleanly left of x1 starburst at 466, 34)
    this.levelBadgeContainer = this.add.container(397, 46).setDepth(23);
    const levelBg = createWoodPanel(this, -53, -8, 106, 16, {
      fillColor: PALETTE.woodDark,
      frameColor: PALETTE.goldAccent,
      highlightColor: 0xffe066,
      shadowColor: PALETTE.woodOutline,
    });
    this.levelBadgeText = this.add
      .text(-48, 0, 'LV.1', {
        fontFamily: FONT_FAMILY,
        fontSize: '6px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 2,
      })
      .setOrigin(0, 0.5);

    const xpBarTrough = this.add.graphics();
    xpBarTrough.fillStyle(PALETTE.woodOutline, 1);
    xpBarTrough.fillRect(-17, -4, 65, 8);
    xpBarTrough.fillStyle(PALETTE.parchmentShade, 1);
    xpBarTrough.fillRect(-16, -3, 63, 6);
    xpBarTrough.fillStyle(PALETTE.parchment, 0.7);
    xpBarTrough.fillRect(-16, -3, 63, 2);

    this.xpBarFill = this.add.graphics();
    this.xpBarPulseFill = this.add.graphics().setAlpha(0);

    this.levelBadgeContainer.add([
      levelBg,
      this.levelBadgeText,
      xpBarTrough,
      this.xpBarFill,
      this.xpBarPulseFill,
    ]);
    this.updateXpBarVisual(0);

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
    const portraitDeck = isPortraitDeckVisible();
    this.dashButton.container.setVisible(isCoarsePointer && !portraitDeck);

    if (isCoarsePointer && !portraitDeck) {
      this.showMobileControlHint();
    }
  }

  private showMobileControlHint(): void {
    if (this.mobileHintText) {
      return;
    }
    this.mobileHintText = this.add
      .text(10, 258, 'DRAG: MOVE  |  SWIPE OR TAP: DASH', {
        fontFamily: FONT_FAMILY,
        fontSize: '6px',
        color: PALETTE.hex.parchment,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 2,
      })
      .setOrigin(0, 0.5)
      .setAlpha(0.85)
      .setDepth(28);

    this.time.delayedCall(6000, () => {
      if (!this.mobileHintText?.active) return;
      this.tweens.add({
        targets: this.mobileHintText,
        alpha: 0,
        duration: 450,
        onComplete: () => {
          this.mobileHintText?.destroy();
          this.mobileHintText = undefined;
        },
      });
    });
  }

  private setupPasarFairyLights(): void {
    this.pasarFairyLights = [];
    PASAR_FAIRY_LIGHTS.forEach(([lx, ly], idx) => {
      const glow = this.add
        .circle(lx, ly, idx % 3 === 0 ? 3.5 : 2.5, 0xffe066, 0.2)
        .setDepth(3);
      this.pasarFairyLights.push(glow);
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.16, to: 0.68 },
        scale: { from: 0.85, to: 1.25 },
        duration: 750 + (idx % 5) * 180,
        delay: (idx * 90) % 700,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });
  }

  private setupUnlockToast(): void {
    this.unlockToastContainer = this.add.container(NATIVE_WIDTH / 2, 50).setDepth(34);
    const panel = createWoodPanel(this, -124, -14, 248, 28, {
      fillColor: PALETTE.pandanGreen,
      rivets: true,
    });
    const text = this.add
      .text(0, 0, 'PASAR MALAM UNLOCKED!', {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    this.unlockToastContainer.add([panel, text]);
    this.unlockToastContainer.setVisible(false);
    this.unlockToastContainer.setAlpha(0);
  }

  private setupBadgeToast(): void {
    this.badgeToastContainer = this.add.container(NATIVE_WIDTH / 2, 50).setDepth(35);
    const panel = createWoodPanel(this, -132, -13, 264, 26, {
      fillColor: PALETTE.pandanGreen,
      frameColor: PALETTE.goldAccent,
      highlightColor: 0xffe066,
      shadowColor: PALETTE.woodDark,
      rivets: true,
    });
    this.badgeToastText = this.add
      .text(0, 0, 'BADGE: ROTI MASTER!', {
        fontFamily: FONT_FAMILY,
        fontSize: '7px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    this.badgeToastContainer.add([panel, this.badgeToastText]);
    this.badgeToastContainer.setVisible(false);
    this.badgeToastContainer.setAlpha(0);
  }

  private checkProgressionBadges(): void {
    const saveData = storageSystem.load();
    const newlyUnlocked = evaluateNewBadges(saveData, this.scoreSystem.score);
    if (newlyUnlocked.length === 0) {
      return;
    }

    storageSystem.unlockBadges(newlyUnlocked.map((b) => b.id));
    audioSystem.playUnlock();
    this.badgeToastQueue.push(...newlyUnlocked);
    this.flushBadgeToastQueue();
  }

  private flushBadgeToastQueue(): void {
    if (this.badgeToastShowing || this.badgeToastQueue.length === 0) {
      return;
    }
    const nextBadge = this.badgeToastQueue.shift();
    if (!nextBadge) {
      return;
    }

    this.badgeToastShowing = true;
    this.badgeToastText.setText(`BADGE: ${nextBadge.title}!`);

    const toastY =
      this.bossVisualActive ||
      this.powerUpSystem.isFeverActive() ||
      this.unlockToastContainer.visible
        ? 86
        : 50;

    this.tweens.killTweensOf(this.badgeToastContainer);
    this.badgeToastContainer.setVisible(true);
    this.badgeToastContainer.setAlpha(1);
    this.badgeToastContainer.setY(toastY - 12);
    this.badgeToastContainer.setScale(0.84);

    this.tweens.add({
      targets: this.badgeToastContainer,
      y: toastY,
      scale: 1,
      duration: 210,
      ease: 'Back.easeOut',
    });

    this.spawnBurst(NATIVE_WIDTH / 2 - 114, toastY, PALETTE.goldAccent, 6);
    this.spawnBurst(NATIVE_WIDTH / 2 + 114, toastY, PALETTE.goldAccent, 6);

    this.time.delayedCall(2600, () => {
      if (!this.badgeToastContainer.active) return;
      this.tweens.add({
        targets: this.badgeToastContainer,
        alpha: 0,
        y: toastY - 10,
        duration: 240,
        ease: 'Quad.easeIn',
        onComplete: () => {
          this.badgeToastContainer.setVisible(false);
          this.badgeToastShowing = false;
          this.flushBadgeToastQueue();
        },
      });
    });
  }

  private checkPasarMalamUnlock(): void {
    if (this.mode !== 'mamak' || this.unlockedPasarMalamThisRun) {
      return;
    }
    if (storageSystem.isPasarMalamUnlocked()) {
      return;
    }
    if (!shouldUnlockPasarMalam(this.scoreSystem.score, this.elapsedMs / 1000)) {
      return;
    }

    storageSystem.unlockPasarMalam();
    this.unlockedPasarMalamThisRun = true;
    audioSystem.playUnlock();
    this.showPasarMalamUnlockToast();
  }

  private showPasarMalamUnlockToast(): void {
    const toastY = this.bossVisualActive ? 84 : 50;
    this.tweens.killTweensOf(this.unlockToastContainer);
    this.unlockToastContainer.setVisible(true);
    this.unlockToastContainer.setAlpha(1);
    this.unlockToastContainer.setY(toastY - 12);
    this.unlockToastContainer.setScale(0.84);

    this.tweens.add({
      targets: this.unlockToastContainer,
      y: toastY,
      scale: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });

    // Golden sparkle celebration bursts flanking the toast
    this.spawnBurst(NATIVE_WIDTH / 2 - 110, toastY, PALETTE.goldAccent, 7);
    this.spawnBurst(NATIVE_WIDTH / 2 + 110, toastY, PALETTE.goldAccent, 7);
    this.spawnBurst(NATIVE_WIDTH / 2, toastY - 10, 0xfff6d6, 6);

    this.time.delayedCall(3200, () => {
      if (!this.unlockToastContainer.active) return;
      this.tweens.add({
        targets: this.unlockToastContainer,
        alpha: 0,
        y: toastY - 10,
        duration: 280,
        ease: 'Quad.easeIn',
        onComplete: () => {
          this.unlockToastContainer.setVisible(false);
        },
      });
    });
  }

  private setupVipOrderSlip(): void {
    // Compact Stardew carved-wood & parchment kopitiam order slip neatly below DIRT bar (x:6, y:60, w:132, h:36)
    this.vipSlipContainer = this.add.container(6, 60).setDepth(20);
    const panel = createWoodPanel(this, 0, 0, 132, 36, {
      fillColor: PALETTE.parchment,
      frameColor: PALETTE.woodMid,
      highlightColor: PALETTE.goldAccent,
      shadowColor: PALETTE.woodDark,
    });
    this.vipHeaderText = this.add
      .text(8, 11, 'VIP ORDER (16s)', {
        fontFamily: FONT_FAMILY,
        fontSize: '5px',
        color: PALETTE.hex.chiliRed,
      })
      .setOrigin(0, 0.5);
    this.vipItemsContainer = this.add.container(0, 0);

    this.vipSlipContainer.add([panel, this.vipHeaderText, this.vipItemsContainer]);
    this.vipSlipContainer.setVisible(false);
    this.vipSlipContainer.setAlpha(0);
  }

  private setupWeatherVisuals(): void {
    // Diagonal monsoon pixel rain streaks layer
    this.rainGraphics = this.add.graphics().setDepth(17);
    this.rainStreaks = [];
    for (let i = 0; i < 42; i++) {
      this.rainStreaks.push({
        x: Phaser.Math.Between(0, NATIVE_WIDTH),
        y: Phaser.Math.Between(0, NATIVE_HEIGHT),
        len: Phaser.Math.Between(8, 15),
        speed: Phaser.Math.Between(240, 340),
      });
    }

    // Compact "HUJAN! +50%" pill (top-center when Magnet is hidden, shifts cleanly below Score plaque if Magnet active)
    this.rainHudContainer = this.add.container(212, 20).setDepth(24);
    const rainPanel = createWoodPanel(this, -56, -9, 112, 18, {
      fillColor: 0x1e3a5f,
      frameColor: 0x5ea3d8,
      highlightColor: 0x9cd4ff,
      shadowColor: PALETTE.woodOutline,
    });
    this.rainHudText = this.add
      .text(0, 0, 'HUJAN! +50%', {
        fontFamily: FONT_FAMILY,
        fontSize: '6px',
        color: '#C7EAFF',
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 2,
      })
      .setOrigin(0.5);
    this.rainHudContainer.add([rainPanel, this.rainHudText]);
    this.rainHudContainer.setVisible(false);
  }

  private updateVipOrder(dt: number): void {
    const tick = this.vipOrderSystem.update(dt, this.elapsedMs, this.mode);
    if (tick.started) {
      this.showVipOrderSlip(tick.started);
    } else if (tick.expired) {
      this.hideVipOrderSlip();
    } else if (tick.activeOrder) {
      const secs = Math.ceil(tick.activeOrder.remainingMs / 1000);
      this.vipHeaderText.setText(`VIP ORDER (${secs}s)`);
      this.vipHeaderText.setColor(secs <= 4 ? PALETTE.hex.chiliRed : PALETTE.hex.woodDark);
    }
  }

  private showVipOrderSlip(order: VipOrder): void {
    this.vipSlipOrderId = order.id;
    this.vipItemsContainer.removeAll(true);
    this.vipItemCounters = [];

    const secs = Math.ceil(order.remainingMs / 1000);
    this.vipHeaderText.setText(`VIP ORDER (${secs}s)`).setColor(PALETTE.hex.woodDark);

    const colWidth = order.items.length === 1 ? 116 : 60;
    order.items.forEach((req, idx) => {
      const baseX = 11 + idx * colWidth;
      const icon = this.add.image(baseX + 4, 24, req.dishKey).setDisplaySize(13, 13);
      const label =
        order.items.length === 1
          ? `${req.caught}/${req.required} ${req.label.toUpperCase()}`
          : `${req.caught}/${req.required}`;
      const counterText = this.add
        .text(baseX + 14, 24, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '5px',
          color: PALETTE.hex.woodOutline,
        })
        .setOrigin(0, 0.5);
      this.vipItemsContainer.add([icon, counterText]);
      this.vipItemCounters.push({
        dishKey: req.dishKey,
        text: counterText,
        required: req.required,
      });
    });

    this.tweens.killTweensOf(this.vipSlipContainer);
    this.vipSlipContainer.setVisible(true);
    this.vipSlipContainer.setAlpha(1);
    this.vipSlipContainer.setX(-144);
    this.tweens.add({
      targets: this.vipSlipContainer,
      x: 6,
      duration: 240,
      ease: 'Back.easeOut',
    });
  }

  private refreshVipOrderSlipProgress(): void {
    const order = this.vipOrderSystem.getActiveOrder();
    if (!order || order.id !== this.vipSlipOrderId) {
      return;
    }
    const single = order.items.length === 1;
    order.items.forEach((req, idx) => {
      const entry = this.vipItemCounters[idx];
      if (!entry || !entry.text.active) return;
      const done = req.caught >= req.required;
      entry.text.setText(
        single ? `${req.caught}/${req.required} ${req.label.toUpperCase()}` : `${req.caught}/${req.required}`,
      );
      entry.text.setColor(done ? PALETTE.hex.pandanGreen : PALETTE.hex.woodOutline);
    });
  }

  private hideVipOrderSlip(): void {
    this.vipSlipOrderId = -1;
    this.tweens.killTweensOf(this.vipSlipContainer);
    this.tweens.add({
      targets: this.vipSlipContainer,
      x: -146,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.vipSlipContainer.setVisible(false);
      },
    });
  }

  private onVipOrderCompleted(tipPoints: number, bonusCombo: number): void {
    const prevMultiplier = this.scoreSystem.multiplier;
    const bonusRes = this.scoreSystem.addBonus(tipPoints, bonusCombo);
    const tieredUp = bonusRes.multiplier > prevMultiplier;

    audioSystem.playUnlock();
    audioSystem.playVoiceTip();

    this.spawnFloatingText(
      Math.round(this.player.x),
      this.player.y - 34,
      `VIP TIP! +${tipPoints}`,
      PALETTE.hex.goldAccent,
      9,
    );
    this.spawnBurst(76, 78, PALETTE.goldAccent, 8);
    this.spawnBurst(this.player.x, this.player.y - 16, PALETTE.goldAccent, 8);
    this.spawnBurst(this.player.x, this.player.y - 16, 0xfff6d6, 6);

    this.hideVipOrderSlip();
    this.addXp(XP_REWARDS.vipOrder, true);

    if (this.powerUpSystem.checkFeverTrigger(bonusRes.combo)) {
      this.onSambalFeverStart();
    }
    this.syncHud(true, tieredUp);
    this.checkPasarMalamUnlock();
    this.checkProgressionBadges();
  }

  private updateWeather(dt: number): void {
    const tick = this.weatherSystem.update(dt, this.elapsedMs);
    if (tick.started) {
      // Soft cool lightning flash when Hujan Lebat rolls in
      this.cameras.main.flash(110, 200, 228, 255, false);
      this.spawnFloatingText(NATIVE_WIDTH / 2, 108, 'HUJAN LEBAT! +50%', '#C7EAFF', 8);
    }
    if (tick.isRaining && !this.isEnding) {
      this.rainHudContainer.setVisible(true);
      const secs = Math.ceil(this.weatherSystem.getRemainingSeconds());
      this.rainHudText.setText(`HUJAN! +50% ${secs}s`);
    } else {
      this.rainHudContainer.setVisible(false);
    }
  }

  private renderRainVisuals(dt: number): void {
    this.rainGraphics.clear();
    if (!this.weatherSystem.isRaining()) {
      return;
    }

    const dtSec = dt / 1000;
    const windAccel = this.weatherSystem.getWindAccelX();
    const windSign = windAccel >= 0 ? 1 : -1;
    const vx = windSign * 95;

    // Subtle cool monsoon atmosphere tint
    this.rainGraphics.fillStyle(0x1b3a5c, 0.11);
    this.rainGraphics.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    // Crisp diagonal pixel rain streaks
    this.rainGraphics.lineStyle(1, 0xc7eaff, 0.55);
    for (const streak of this.rainStreaks) {
      streak.x += vx * dtSec;
      streak.y += streak.speed * dtSec;
      if (streak.y > NATIVE_HEIGHT + 12) {
        streak.y = -Phaser.Math.Between(6, 24);
        streak.x = Phaser.Math.Between(-30, NATIVE_WIDTH + 30);
      }
      if (streak.x < -36) {
        streak.x = NATIVE_WIDTH + 20;
      } else if (streak.x > NATIVE_WIDTH + 36) {
        streak.x = -20;
      }
      const x1 = Math.round(streak.x);
      const y1 = Math.round(streak.y);
      const dx = Math.round(windSign * (streak.len * 0.38));
      this.rainGraphics.lineBetween(x1, y1, x1 + dx, y1 + streak.len);
    }
  }

  private updateOyen(dt: number): void {
    if (!this.oyenSprite) {
      if (this.elapsedMs >= this.nextOyenAtMs) {
        this.spawnOyen();
      }
      return;
    }

    const dtSec = dt / 1000;
    this.oyenSprite.x += this.oyenDir * 64 * dtSec;

    // Pet Oyen: dashing past Oyen within 36px (once per visit)
    const isDashing = this.elapsedMs < this.dashEndTime;
    if (
      !this.oyenPettedThisVisit &&
      isDashing &&
      Math.abs(this.player.x - this.oyenSprite.x) <= 36
    ) {
      this.oyenPettedThisVisit = true;
      const prevMultiplier = this.scoreSystem.multiplier;
      const petRes = this.scoreSystem.addBonus(50, 2);
      const tieredUp = petRes.multiplier > prevMultiplier;

      audioSystem.playMeow();
      this.spawnFloatingText(
        Math.round(this.oyenSprite.x),
        214,
        'PET OYEN! +2 COMBO',
        '#FFD166',
        7,
      );

      // Cute floating heart & sparkles above Oyen
      const heart = this.add
        .image(Math.round(this.oyenSprite.x), 226, 'heart')
        .setDisplaySize(12, 12)
        .setDepth(28);
      this.tweens.add({
        targets: heart,
        y: 204,
        alpha: 0,
        duration: 580,
        ease: 'Quad.easeOut',
        onComplete: () => heart.destroy(),
      });
      this.spawnBurst(this.oyenSprite.x, 232, 0xff9eb5, 6);
      this.spawnBurst(this.oyenSprite.x, 232, PALETTE.goldAccent, 5);

      // Happy little Oyen hop
      this.tweens.add({
        targets: this.oyenSprite,
        y: 236,
        duration: 110,
        yoyo: true,
        ease: 'Quad.easeOut',
      });

      if (this.powerUpSystem.checkFeverTrigger(petRes.combo)) {
        this.onSambalFeverStart();
      }
      this.syncHud(true, tieredUp);
      this.checkPasarMalamUnlock();
      this.checkProgressionBadges();
    }

    // Despawn when Oyen trots off the opposite edge
    if (
      (this.oyenDir > 0 && this.oyenSprite.x > NATIVE_WIDTH + 28) ||
      (this.oyenDir < 0 && this.oyenSprite.x < -28)
    ) {
      this.oyenSprite.destroy();
      this.oyenSprite = null;
      this.nextOyenAtMs = this.elapsedMs + Phaser.Math.Between(22000, 28000);
    }
  }

  private spawnOyen(): void {
    this.oyenDir = Math.random() < 0.5 ? 1 : -1;
    const startX = this.oyenDir > 0 ? -24 : NATIVE_WIDTH + 24;
    this.oyenSprite = this.add.sprite(startX, 244, 'oyen', 0).setDepth(11);
    this.oyenSprite.setFlipX(this.oyenDir < 0);
    this.oyenSprite.play('oyen-trot');
    this.oyenPettedThisVisit = false;
    audioSystem.playMeow();
  }

  private setupBossBanner(): void {
    this.bossBannerContainer = this.add.container(NATIVE_WIDTH / 2, 50).setDepth(32);
    const panel = createWoodPanel(this, -96, -14, 192, 28, {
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

  private setupLevelUpBanner(): void {
    this.levelUpBannerContainer = this.add.container(NATIVE_WIDTH / 2, 54).setDepth(36);
    const panel = createWoodPanel(this, -148, -19, 296, 38, {
      fillColor: PALETTE.woodDark,
      frameColor: PALETTE.goldAccent,
      highlightColor: 0xffe066,
      shadowColor: PALETTE.woodOutline,
      rivets: true,
    });
    this.levelUpTitleText = this.add
      .text(0, -7, 'LEVEL 2! NYONYA KOPITIAM', {
        fontFamily: FONT_FAMILY,
        fontSize: '7px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.levelUpSubText = this.add
      .text(0, 8, 'MAKCIK LEHA + GRENADES!', {
        fontFamily: FONT_FAMILY,
        fontSize: '6px',
        color: PALETTE.hex.parchment,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 2,
      })
      .setOrigin(0.5);

    this.levelUpBannerContainer.add([panel, this.levelUpTitleText, this.levelUpSubText]);
    this.levelUpBannerContainer.setVisible(false);
    this.levelUpBannerContainer.setAlpha(0);
  }

  private addXp(amount: number, pulse: boolean): void {
    if (this.isEnding || amount <= 0) {
      return;
    }
    this.totalXp += amount;
    const progress = getXpProgressForTotal(this.totalXp);
    this.updateXpBarVisual(progress.ratio);
    if (pulse) {
      this.pulseXpBarGold();
    }
  }

  private updateXpBarVisual(ratio: number): void {
    const clamped = Phaser.Math.Clamp(ratio, 0, 1);
    const fillW = Math.round(63 * clamped);
    if (Math.abs(clamped - this.lastRenderedXpRatio) < 0.004 && fillW === Math.round(63 * Math.max(0, this.lastRenderedXpRatio))) {
      return;
    }
    this.lastRenderedXpRatio = clamped;

    this.xpBarFill.clear();
    this.xpBarPulseFill.clear();
    if (fillW <= 0) {
      return;
    }

    // Smooth pandan-gold pixel fill bar (bright pandan base + warm golden top highlight)
    this.xpBarFill.fillStyle(PALETTE.pandanGreen, 1);
    this.xpBarFill.fillRect(-16, -3, fillW, 6);
    this.xpBarFill.fillStyle(0x9be54c, 1);
    this.xpBarFill.fillRect(-16, -3, fillW, 4);
    this.xpBarFill.fillStyle(PALETTE.goldAccent, 1);
    this.xpBarFill.fillRect(-16, -3, fillW, 2);

    this.xpBarPulseFill.fillStyle(0xffe066, 0.9);
    this.xpBarPulseFill.fillRect(-16, -3, fillW, 6);
  }

  private pulseXpBarGold(): void {
    this.tweens.killTweensOf(this.xpBarPulseFill);
    this.xpBarPulseFill.setAlpha(0.9);
    this.tweens.add({
      targets: this.xpBarPulseFill,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeOut',
    });
  }

  private checkLevelUp(): void {
    const progress = getXpProgressForTotal(this.totalXp);
    this.updateXpBarVisual(progress.ratio);
    if (progress.level <= this.currentLevel) {
      return;
    }

    const prevConfig = getLevelConfig(this.currentLevel, this.mode);
    this.currentLevel = progress.level;
    const config = getLevelConfig(this.currentLevel, this.mode);
    const stage = config.restaurant;
    const isNewRestaurant =
      stage.bgKey !== prevConfig.restaurant.bgKey || config.chefKey !== prevConfig.chefKey;

    this.currentRestaurantName = stage.restaurantName;
    this.activeChefKey = config.chefKey;

    // Sparkling fresh floor reset on every Level Up!
    this.clearFloorForLevelUp();

    // Update & bounce HUD LV + XP plaque
    this.levelBadgeText.setText(`LV.${this.currentLevel}`);
    this.lastRenderedXpRatio = -1;
    this.updateXpBarVisual(progress.ratio);
    this.pulseXpBarGold();
    this.tweens.killTweensOf(this.levelBadgeContainer);
    this.levelBadgeContainer.setScale(1);
    this.tweens.add({
      targets: this.levelBadgeContainer,
      scale: 1.18,
      duration: 150,
      yoyo: true,
      ease: 'Back.easeOut',
    });

    if (isNewRestaurant) {
      // Smooth restaurant background & counter transition when entering a new venue (LV. 6, 11, 16)
      if (this.bgImage.texture.key !== stage.bgKey) {
        const prevBgKey = this.bgImage.texture.key;
        const crossfadeOverlay = this.add.image(0, 0, prevBgKey).setOrigin(0, 0).setDepth(1);
        this.bgImage.setTexture(stage.bgKey);
        this.counterOverlay
          .setTexture(stage.bgKey)
          .setCrop(0, stage.counterCropY, NATIVE_WIDTH, stage.counterCropH);

        // Hide Pasar Malam fairy lights once transitioning to a new indoor/street restaurant
        if (stage.bgKey !== 'bg-pasar-malam' && this.pasarFairyLights.length > 0) {
          for (const light of this.pasarFairyLights) {
            if (light.active) {
              this.tweens.killTweensOf(light);
              light.setVisible(false);
            }
          }
        }

        this.cameras.main.flash(180, 255, 232, 160, false);
        this.tweens.add({
          targets: crossfadeOverlay,
          alpha: 0,
          duration: 420,
          ease: 'Quad.easeOut',
          onComplete: () => crossfadeOverlay.destroy(),
        });
      }

      // Reposition Chef behind the new restaurant's counter & wok-smoke swap
      this.chefY = stage.chefY;
      this.throwOriginY = stage.throwOriginY;
      this.chef.setY(this.chefY);

      this.spawnChefSwapSmoke();
      this.chef.setTexture(this.activeChefKey, 0);
      this.chef.play(
        this.bossVisualActive ? `${this.activeChefKey}-angry` : `${this.activeChefKey}-walk`,
      );
      this.tweens.killTweensOf(this.chef);
      this.chef.setScale(1.15);
      this.tweens.add({
        targets: this.chef,
        scaleX: 1.36,
        scaleY: 1.36,
        duration: 150,
        yoyo: true,
        ease: 'Back.easeOut',
      });
    }

    audioSystem.playUnlock();

    // Celebratory carved-wood Level-Up Banner (2.6s): full venue reveal every 5 levels, crisp speed-up otherwise
    const bannerY = this.bossVisualActive || this.powerUpSystem.isFeverActive() ? 88 : 54;
    if (isNewRestaurant) {
      this.levelUpTitleText.setText(`LEVEL ${this.currentLevel}! ${stage.shortName}`);
      const subLine = stage.newHazardLabel
        ? `${config.chefName} + ${stage.newHazardLabel}!`
        : `${config.chefName} + WOK HEI CHAOS!`;
      this.levelUpSubText.setText(subLine);
    } else {
      this.levelUpTitleText.setText(`LEVEL ${this.currentLevel}!`);
      this.levelUpSubText.setText('+ SPEED UP!');
    }

    this.tweens.killTweensOf(this.levelUpBannerContainer);
    this.levelUpBannerContainer.setVisible(true);
    this.levelUpBannerContainer.setAlpha(1);
    this.levelUpBannerContainer.setY(bannerY - 12);
    this.levelUpBannerContainer.setScale(0.84);
    this.tweens.add({
      targets: this.levelUpBannerContainer,
      y: bannerY,
      scale: 1,
      duration: 210,
      ease: 'Back.easeOut',
    });

    this.spawnBurst(NATIVE_WIDTH / 2 - 134, bannerY, PALETTE.goldAccent, 7);
    this.spawnBurst(NATIVE_WIDTH / 2 + 134, bannerY, PALETTE.goldAccent, 7);

    const shownLevel = this.currentLevel;
    this.time.delayedCall(2600, () => {
      if (!this.levelUpBannerContainer.active || this.currentLevel !== shownLevel) {
        return;
      }
      this.tweens.add({
        targets: this.levelUpBannerContainer,
        alpha: 0,
        y: bannerY - 10,
        duration: 240,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (this.currentLevel === shownLevel) {
            this.levelUpBannerContainer.setVisible(false);
          }
        },
      });
    });
  }

  private spawnChefSwapSmoke(): void {
    const cx = Math.round(this.chef.x);
    const cy = this.chefY;
    for (let i = 0; i < 10; i++) {
      const ox = Phaser.Math.Between(-20, 20);
      const oy = Phaser.Math.Between(-18, 12);
      const radius = Phaser.Math.Between(6, 12);
      const isGold = i % 3 === 0;
      const puff = this.add.graphics().setPosition(cx + ox, cy + oy).setDepth(6);
      puff.fillStyle(isGold ? PALETTE.goldAccent : 0xfff8e7, 0.92);
      puff.fillCircle(0, 0, radius);
      puff.setScale(0.45);
      this.tweens.add({
        targets: puff,
        x: puff.x + Phaser.Math.Between(-14, 14),
        y: puff.y - Phaser.Math.Between(12, 26),
        scaleX: 1.35,
        scaleY: 1.35,
        alpha: 0,
        duration: Phaser.Math.Between(340, 500),
        delay: i * 16,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
    this.spawnBurst(cx, cy - 10, PALETTE.goldAccent, 10);
  }

  private setupPowerUpVisuals(): void {
    // Pulsing golden-chocolate magnetic ring around the customer
    this.magnetRingGraphics = this.add.graphics().setDepth(9);

    // Oversized silver-gold Giant Dulang Tray graphic rendered at the player's hands when Big Plate is active
    this.bigPlateGraphics = this.add.graphics().setDepth(11);

    // Subtle icy-cyan screen edge shimmer during Slow-Motion Time
    this.slowTimeBorderGraphics = this.add.graphics().setDepth(18);

    // Warm golden-chili border glow during Sambal Fever
    this.feverBorderGraphics = this.add.graphics().setDepth(19);

    // Compact carved-wood Magnet status pill in the top-center HUD gap
    this.magnetHudContainer = this.add.container(212, 20).setDepth(24);
    const magnetPanel = createWoodPanel(this, -56, -9, 112, 18, {
      fillColor: PALETTE.woodDark,
      frameColor: PALETTE.goldAccent,
      highlightColor: 0xffe066,
      shadowColor: PALETTE.woodMid,
    });
    this.magnetHudText = this.add
      .text(0, 0, 'MAGNET 5.0s', {
        fontFamily: FONT_FAMILY,
        fontSize: '6px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 2,
      })
      .setOrigin(0.5);
    this.magnetHudContainer.add([magnetPanel, this.magnetHudText]);
    this.magnetHudContainer.setVisible(false);

    // Compact icy-cyan Slow-Mo status pill
    this.slowTimeHudContainer = this.add.container(212, 20).setDepth(24);
    const slowPanel = createWoodPanel(this, -56, -9, 112, 18, {
      fillColor: 0x16384f,
      frameColor: 0x66e0ff,
      highlightColor: 0xb8f3ff,
      shadowColor: PALETTE.woodOutline,
    });
    this.slowTimeHudText = this.add
      .text(0, 0, 'SLOW-MO 5.5s', {
        fontFamily: FONT_FAMILY,
        fontSize: '6px',
        color: '#B8F3FF',
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 2,
      })
      .setOrigin(0.5);
    this.slowTimeHudContainer.add([slowPanel, this.slowTimeHudText]);
    this.slowTimeHudContainer.setVisible(false);

    // Compact gleaming gold-silver Big Plate status pill
    this.bigPlateHudContainer = this.add.container(212, 20).setDepth(24);
    const bigPlatePanel = createWoodPanel(this, -56, -9, 112, 18, {
      fillColor: 0x4a3418,
      frameColor: 0xffe066,
      highlightColor: 0xfff8dc,
      shadowColor: PALETTE.woodOutline,
    });
    this.bigPlateHudText = this.add
      .text(0, 0, 'BIG PLATE 7.0s', {
        fontFamily: FONT_FAMILY,
        fontSize: '6px',
        color: '#FFF3B0',
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 2,
      })
      .setOrigin(0.5);
    this.bigPlateHudContainer.add([bigPlatePanel, this.bigPlateHudText]);
    this.bigPlateHudContainer.setVisible(false);

    // Carved-wood Sambal Fever banner (dynamically shifts below Boss banner if both are active)
    this.feverBannerContainer = this.add.container(NATIVE_WIDTH / 2, 52).setDepth(33);
    const feverPanel = createWoodPanel(this, -112, -13, 224, 26, {
      fillColor: PALETTE.goldAccent,
      frameColor: PALETTE.chiliRed,
      highlightColor: 0xff8a3d,
      shadowColor: PALETTE.woodDark,
      rivets: true,
    });
    this.feverBannerText = this.add
      .text(0, 0, 'SAMBAL FEVER! 2X', {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.chiliRed,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.feverBannerContainer.add([feverPanel, this.feverBannerText]);
    this.feverBannerContainer.setVisible(false);
    this.feverBannerContainer.setAlpha(0);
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
        if (pointer.wasTouch && !isPortraitDeckVisible()) {
          this.dashButton.container.setVisible(true);
          this.showMobileControlHint();
        }
        if (this.isPaused || currentlyOver.length > 0) {
          return;
        }
        this.pointerDragActive = true;
        this.pointerTargetX = Phaser.Math.Clamp(pointer.x, PLAYER_MIN_X, PLAYER_MAX_X);
        if (pointer.wasTouch) {
          this.touchSwipeActive = true;
          this.touchSwipeStartX = pointer.x;
          this.touchSwipeStartTime = pointer.time;
        } else {
          this.touchSwipeActive = false;
        }
      },
    );

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.isPaused || !pointer.isDown || !this.pointerDragActive) {
        return;
      }
      this.pointerTargetX = Phaser.Math.Clamp(pointer.x, PLAYER_MIN_X, PLAYER_MAX_X);

      if (pointer.wasTouch && this.touchSwipeActive) {
        const dt = pointer.time - this.touchSwipeStartTime;
        const dx = pointer.x - this.touchSwipeStartX;
        if (dt > TOUCH_SWIPE_WINDOW_MS) {
          this.touchSwipeStartX = pointer.x;
          this.touchSwipeStartTime = pointer.time;
        } else if (Math.abs(dx) >= TOUCH_SWIPE_DISTANCE_PX) {
          const swipeDir = dx > 0 ? 1 : -1;
          this.facingDir = swipeDir;
          this.tryDash(swipeDir);
          this.touchSwipeStartX = pointer.x;
          this.touchSwipeStartTime = pointer.time;
        }
      }
    });

    this.input.on('pointerup', () => {
      this.pointerDragActive = false;
      this.touchSwipeActive = false;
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
    this.touchSwipeActive = false;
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

    // Furious steam puffs while Boss is enraged (telegraph, barrage, and banner dismissal)
    if (this.bossVisualActive && Math.random() < 0.26) {
      this.spawnChefSteamPuff();
    }
  }

  private onBossTelegraphStart(): void {
    this.bossVisualActive = true;
    audioSystem.playBossWarning();
    audioSystem.playVoiceAmuk();
    audioSystem.setBossTempo(true);
    this.cameras.main.shake(220, 0.005);

    this.chef.play(`${this.activeChefKey}-angry`);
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
        if (this.bossVisualActive) {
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
    this.nextThrowAtMs = this.elapsedMs + 700;
    storageSystem.incrementStat('bossWavesSurvived');
    this.checkProgressionBadges();

    // Keep chef enraged (Frame 3 + steam + shake) until the warning banner finishes dismissing
    this.tweens.killTweensOf(this.bossBannerContainer);
    this.tweens.add({
      targets: this.bossBannerContainer,
      alpha: 0,
      y: 42,
      delay: 360,
      duration: 220,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.bossBannerContainer.setVisible(false);
        this.bossVisualActive = false;
        this.chef.clearTint();
        this.chef.play(`${this.activeChefKey}-walk`);
      },
    });
  }

  private spawnBossThrow(plan: BossThrowPlan, elapsedSec: number): void {
    this.cameras.main.shake(70, 0.003);

    if (plan.isTehTarik) {
      this.spawnTehTarik(plan.targetX);
      return;
    }

    const foods = getFoodsForModeAndLevel(this.mode, this.currentLevel);
    const hazards = getHazardsForModeAndLevel(this.mode, this.currentLevel);
    const def: FoodDefinition = plan.isBomb
      ? hazards[Phaser.Math.Between(0, hazards.length - 1)]
      : foods[Phaser.Math.Between(0, foods.length - 1)];

    this.spawnParabolicItem(def, elapsedSec, plan.targetX, 1.08);
  }

  private updateChef(dt: number): void {
    const elapsedSec = this.elapsedMs / 1000;
    const isBossActive = this.bossVisualActive;
    const levelConfig = getLevelConfig(this.currentLevel);
    const baseSpeed = isBossActive ? 95 : 62 + Math.min(48, elapsedSec * 0.45);
    const chefSpeed = baseSpeed * levelConfig.paceSpeedFactor;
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

    const angryAnim = `${this.activeChefKey}-angry`;
    const walkAnim = `${this.activeChefKey}-walk`;
    if (isBossActive) {
      if (this.chef.anims.currentAnim?.key !== angryAnim) {
        this.chef.play(angryAnim);
      }
    } else if (this.elapsedMs >= this.chefThrowAnimUntil) {
      if (this.chef.anims.currentAnim?.key !== walkAnim) {
        this.chef.play(walkAnim);
      }
    }
  }

  private updatePlayer(dt: number): void {
    const dtSec = dt / 1000;
    if (virtualInput.consumeDash()) {
      this.tryDash();
    }
    const isDashing = this.elapsedMs < this.dashEndTime;

    let moveDir = 0;
    let moveStrength = 1;
    const leftDown = this.cursors?.left.isDown || this.keyA?.isDown;
    const rightDown = this.cursors?.right.isDown || this.keyD?.isDown;
    const joyAxisX = virtualInput.getAxisX();

    if (leftDown && !rightDown) {
      moveDir = -1;
      this.pointerDragActive = false;
    } else if (rightDown && !leftDown) {
      moveDir = 1;
      this.pointerDragActive = false;
    } else if (joyAxisX !== 0) {
      moveDir = joyAxisX > 0 ? 1 : -1;
      moveStrength = Math.min(1, Math.abs(joyAxisX) * 1.4);
      this.pointerDragActive = false;
    }

    if (isDashing) {
      this.player.x += this.facingDir * DASH_SPEED * dtSec;
      this.spawnDashDust();
    } else if (moveDir !== 0) {
      this.facingDir = moveDir;
      this.player.x += moveDir * PLAYER_SPEED * moveStrength * dtSec;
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
    const hurtAnim = `${this.characterId}-hurt`;
    const dashAnim = `${this.characterId}-dash`;
    const runAnim = `${this.characterId}-run`;
    const idleAnim = `${this.characterId}-idle`;

    if (this.elapsedMs < this.hurtAnimUntil) {
      if (this.player.anims.currentAnim?.key !== hurtAnim) {
        this.player.play(hurtAnim);
      }
    } else if (isDashing) {
      if (this.player.anims.currentAnim?.key !== dashAnim) {
        this.player.play(dashAnim);
      }
    } else if (moveDir !== 0) {
      if (this.player.anims.currentAnim?.key !== runAnim) {
        this.player.play(runAnim);
      }
    } else {
      if (this.player.anims.currentAnim?.key !== idleAnim) {
        this.player.play(idleAnim);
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

  private tryDash(overrideDir?: number): void {
    if (this.isEnding || this.isPaused) {
      return;
    }
    if (this.elapsedMs < this.dashCooldownUntil) {
      return;
    }

    if (overrideDir !== undefined && overrideDir !== 0) {
      this.facingDir = overrideDir > 0 ? 1 : -1;
    } else {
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
    }

    this.dashEndTime = this.elapsedMs + DASH_DURATION_MS;
    this.dashCooldownUntil = this.elapsedMs + this.dashCooldownMs;
    this.player.play(`${this.characterId}-dash`);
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

  private syncPlayerTrayHitbox(): void {
    const playerBody = this.player?.body as Phaser.Physics.Arcade.Body | undefined;
    if (!playerBody) {
      return;
    }
    const trayWidth =
      34 + this.characterDef.trayWidthBonus + this.powerUpSystem.getBigPlateWidthBonus();
    const trayOffsetX = Math.round((48 - trayWidth) / 2);
    playerBody.setSize(trayWidth, 26);
    playerBody.setOffset(trayOffsetX, 10);
  }

  private updateSpawning(dt: number, worldTimeScale: number): void {
    // Suppress normal random throws while Boss telegraph/barrage is active
    if (this.bossSystem.isActive) {
      return;
    }

    // Slow down throw cadence proportionally while Slow-Motion Time is active
    if (worldTimeScale < 1) {
      this.nextThrowAtMs += dt * (1 - worldTimeScale);
    }

    const elapsedSec = this.elapsedMs / 1000;

    // Periodic Teh Tarik curved bonus spawn (boosted frequency during Sambal Fever!)
    if (this.elapsedMs >= this.nextTehTarikAtMs) {
      this.spawnTehTarik(this.chef.x);
      const baseDelay = getNextTehTarikDelayMs(false);
      const nextDelay = this.powerUpSystem.isFeverActive()
        ? Math.max(2400, Math.round(baseDelay * 0.42))
        : baseDelay;
      this.nextTehTarikAtMs = this.elapsedMs + nextDelay;
    }

    // Periodic Milo Dinosaur (Food Magnet) power-up every ~16-20s when magnet is not active
    if (this.elapsedMs >= this.nextMiloDinoAtMs) {
      if (canSpawnMiloDino(this.powerUpSystem.isMagnetActive())) {
        this.spawnPowerUp(MILO_DINO_DEF, elapsedSec, 0xd48b28);
        this.nextMiloDinoAtMs = this.elapsedMs + Phaser.Math.Between(16000, 20000);
      } else {
        this.nextMiloDinoAtMs = this.elapsedMs + 2500;
      }
    }

    // Periodic Slow-Motion Time stopwatch booster (~18-24s) with icy-cyan aura
    if (this.elapsedMs >= this.nextSlowTimeAtMs) {
      if (canSpawnSlowTime(this.powerUpSystem.isSlowTimeActive())) {
        this.spawnPowerUp(SLOW_TIME_DEF, elapsedSec, 0x66e0ff);
        this.nextSlowTimeAtMs = this.elapsedMs + Phaser.Math.Between(19000, 25000);
      } else {
        this.nextSlowTimeAtMs = this.elapsedMs + 2500;
      }
    }

    // Periodic Bigger Plate dulang booster (~17-23s) with bright gold-silver aura
    if (this.elapsedMs >= this.nextBigPlateAtMs) {
      if (canSpawnBigPlate(this.powerUpSystem.isBigPlateActive())) {
        this.spawnPowerUp(BIG_PLATE_DEF, elapsedSec, 0xffe066);
        this.nextBigPlateAtMs = this.elapsedMs + Phaser.Math.Between(17000, 23000);
      } else {
        this.nextBigPlateAtMs = this.elapsedMs + 2500;
      }
    }

    // Rare Kopi O (+1 Heart) power-up when lives < maxLives
    if (this.elapsedMs >= this.nextKopiOAtMs) {
      if (canSpawnKopiO(this.scoreSystem.lives, this.scoreSystem.maxLives)) {
        this.spawnPowerUp(KOPI_O_DEF, elapsedSec, 0xffc6b8);
        this.nextKopiOAtMs = this.elapsedMs + Phaser.Math.Between(16000, 22000);
      } else {
        this.nextKopiOAtMs = this.elapsedMs + 3000;
      }
    }

    // Periodic Bouncing Musang King Durian bonus (~20-26s)
    if (this.elapsedMs >= this.nextDurianAtMs) {
      this.spawnDurian(elapsedSec);
      this.nextDurianAtMs = this.elapsedMs + Phaser.Math.Between(20000, 26000);
    }

    // Periodic cleaning item (Penyapu Broom / Mop & Bucket) every ~9-13s whenever the floor has dirt
    if (this.elapsedMs >= this.nextCleanerAtMs) {
      if (this.dirtSystem.dirt > 0) {
        this.spawnCleaner(this.pickCleanerDef(), elapsedSec);
        this.nextCleanerAtMs = this.elapsedMs + Phaser.Math.Between(9000, 13000);
      } else {
        this.nextCleanerAtMs = this.elapsedMs + 2500;
      }
    }

    if (this.elapsedMs < this.nextThrowAtMs) {
      return;
    }

    this.spawnNormalItem(elapsedSec);
    const levelConfig = getLevelConfig(this.currentLevel);
    const interval = Math.round(
      getThrowIntervalMs(elapsedSec, this.mode) * levelConfig.throwIntervalFactor,
    );
    const jitter = Phaser.Math.Between(-90, 90);
    this.nextThrowAtMs = this.elapsedMs + Math.max(300, interval + jitter);
  }

  private spawnNormalItem(elapsedSec: number): void {
    if (!this.bossVisualActive) {
      this.chef.play(`${this.activeChefKey}-throw`);
      this.chefThrowAnimUntil = this.elapsedMs + 220;
    }

    const levelConfig = getLevelConfig(this.currentLevel);
    const isBomb = Math.random() < getBombChance(elapsedSec, this.mode);

    // Small extra chance for Chef to toss a cleaner during normal throws when floor dirt >= 30
    if (
      !isBomb &&
      this.dirtSystem.dirt >= 30 &&
      Math.random() < 0.25 &&
      this.dirtSystem.shouldSpawnCleaner(Math.random())
    ) {
      this.spawnCleaner(this.pickCleanerDef(), elapsedSec);
      return;
    }

    const foods = getFoodsForModeAndLevel(this.mode, this.currentLevel);
    const hazards = getHazardsForModeAndLevel(this.mode, this.currentLevel);
    const def: FoodDefinition = isBomb
      ? hazards[Phaser.Math.Between(0, hazards.length - 1)]
      : foods[Phaser.Math.Between(0, foods.length - 1)];

    const spread = Math.round(getHorizontalSpread(elapsedSec, this.mode) * levelConfig.spreadFactor);
    const rawOffset = Phaser.Math.Between(-spread, spread);
    const targetX = Phaser.Math.Clamp(this.chef.x + rawOffset, 56, 424);

    this.spawnParabolicItem(def, elapsedSec, targetX, 1);

    // Signature escalated Chef double-throw: quick second food item 140ms later in an opposite arc
    if (levelConfig.doubleThrowChance > 0 && Math.random() < levelConfig.doubleThrowChance) {
      const oppositeSign = rawOffset >= 0 ? -1 : 1;
      const minOpp = Math.min(48, Math.round(spread * 0.4));
      const oppOffset = oppositeSign * Phaser.Math.Between(minOpp, Math.max(minOpp, spread));
      this.time.delayedCall(140, () => {
        if (this.isEnding || this.isPaused || this.bossSystem.isActive || !this.chef?.active) {
          return;
        }
        if (!this.bossVisualActive) {
          this.chef.play(`${this.activeChefKey}-throw`);
          this.chefThrowAnimUntil = this.elapsedMs + 200;
        }
        const liveFoods = getFoodsForModeAndLevel(this.mode, this.currentLevel);
        const secondDef = liveFoods[Phaser.Math.Between(0, liveFoods.length - 1)];
        const secondTargetX = Phaser.Math.Clamp(this.chef.x + oppOffset, 56, 424);
        this.spawnParabolicItem(secondDef, this.elapsedMs / 1000, secondTargetX, 1);
      });
    }
  }

  private spawnParabolicItem(
    def: FoodDefinition,
    elapsedSec: number,
    targetX: number,
    speedScale: number,
  ): void {
    const sprite = this.itemsGroup.create(
      Math.round(this.chef.x),
      this.throwOriginY,
      def.key,
    ) as Phaser.Physics.Arcade.Sprite;

    sprite.setDepth(8);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(20, 20);
    body.setOffset(4, 4);

    let gravityY = getGravityY(elapsedSec, this.mode) * (def.gravityScale ?? 1) * speedScale;
    const launchSpeed = getLaunchSpeed(elapsedSec, this.mode) * speedScale;
    let effectiveTargetX = targetX;
    let vy = -launchSpeed * Phaser.Math.FloatBetween(0.55, 0.85);
    let spinSpeed = Phaser.Math.FloatBetween(-140, 140);

    if (def.key === 'grenade') {
      // Heavy fast drop (1.18x gravity from GRENADE_HAZARD)
      vy = -launchSpeed * Phaser.Math.FloatBetween(0.42, 0.64);
      spinSpeed = Phaser.Math.FloatBetween(-190, 190);
    } else if (def.key === 'rocket') {
      // High-speed diagonal swoop aimed steeply across the lane
      const dx = effectiveTargetX - this.chef.x;
      if (Math.abs(dx) < 75) {
        const dir = dx >= 0 ? 1 : -1;
        effectiveTargetX = Phaser.Math.Clamp(
          this.chef.x + dir * Phaser.Math.Between(90, 165),
          48,
          432,
        );
      }
      gravityY *= 1.18;
      vy = -launchSpeed * Phaser.Math.FloatBetween(0.24, 0.42);
      spinSpeed = 0;
    } else if (def.key === 'flaming-wok') {
      // Fast spinning cast-iron wok (~9.5 rad/s ≈ 545 deg/s)
      spinSpeed = (Math.random() < 0.5 ? -1 : 1) * 545;
    }

    const dy = PLAYER_Y - this.throwOriginY;
    const disc = vy * vy + 2 * gravityY * dy;
    const flightTime = (-vy + Math.sqrt(Math.max(1, disc))) / gravityY;
    let vx = (effectiveTargetX - this.chef.x) / Math.max(0.35, flightTime);

    if (def.key === 'rocket') {
      vx *= 1.16;
      vy = Math.max(vy * 0.72, -110);
    }

    body.setGravityY(gravityY);
    body.setVelocity(vx, vy);

    if (def.key === 'rocket') {
      sprite.angle = Phaser.Math.RadToDeg(Math.atan2(vy, vx)) + 45;
    }

    const itemData: FallingItemData = {
      def,
      spinSpeed,
      ageSec: 0,
    };
    sprite.setData('itemData', itemData);
  }

  private spawnPowerUp(def: FoodDefinition, elapsedSec: number, glowColor: number): void {
    if (!this.bossVisualActive) {
      this.chef.play(`${this.activeChefKey}-throw`);
      this.chefThrowAnimUntil = this.elapsedMs + 240;
    }

    const targetX = Phaser.Math.Clamp(
      this.chef.x + Phaser.Math.Between(-120, 120),
      68,
      412,
    );

    const glow = this.add
      .circle(Math.round(this.chef.x), this.throwOriginY, 15, glowColor, 0.36)
      .setDepth(8);

    const sprite = this.itemsGroup.create(
      Math.round(this.chef.x),
      this.throwOriginY,
      def.key,
    ) as Phaser.Physics.Arcade.Sprite;

    sprite.setDepth(9);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(22, 22);
    body.setOffset(3, 3);

    const gravityY = getGravityY(elapsedSec, this.mode) * (def.gravityScale ?? 0.85);
    const launchSpeed = getLaunchSpeed(elapsedSec, this.mode) * 0.92;
    const vy = -launchSpeed * Phaser.Math.FloatBetween(0.6, 0.8);
    const dy = PLAYER_Y - this.throwOriginY;
    const disc = vy * vy + 2 * gravityY * dy;
    const flightTime = (-vy + Math.sqrt(Math.max(1, disc))) / gravityY;
    const vx = (targetX - this.chef.x) / Math.max(0.4, flightTime);

    body.setGravityY(gravityY);
    body.setVelocity(vx, vy);

    const itemData: FallingItemData = {
      def,
      spinSpeed: Phaser.Math.FloatBetween(-45, 45),
      ageSec: 0,
      glow,
    };
    sprite.setData('itemData', itemData);
  }

  private pickCleanerDef(): FoodDefinition {
    const mopChance = this.dirtSystem.dirt >= 55 ? 0.6 : 0.35;
    return Math.random() < mopChance ? MOP_BUCKET_DEF : BROOM_DEF;
  }

  private spawnCleaner(def: FoodDefinition, elapsedSec: number): void {
    this.spawnPowerUp(def, elapsedSec, 0x66f0ff);
  }

  private spawnDurian(elapsedSec: number): void {
    if (!this.bossVisualActive) {
      this.chef.play(`${this.activeChefKey}-throw`);
      this.chefThrowAnimUntil = this.elapsedMs + 240;
    }

    const targetX = Phaser.Math.Clamp(
      this.chef.x + Phaser.Math.Between(-130, 130),
      72,
      408,
    );

    const glow = this.add
      .circle(Math.round(this.chef.x), this.throwOriginY, 16, 0x9be54c, 0.36)
      .setDepth(8);

    const sprite = this.itemsGroup.create(
      Math.round(this.chef.x),
      this.throwOriginY,
      DURIAN_DEF.key,
    ) as Phaser.Physics.Arcade.Sprite;

    sprite.setDepth(9);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(22, 22);
    body.setOffset(4, 4);

    const gravityY = getGravityY(elapsedSec, this.mode) * (DURIAN_DEF.gravityScale ?? 0.96);
    const launchSpeed = getLaunchSpeed(elapsedSec, this.mode) * 0.96;
    const vy = -launchSpeed * Phaser.Math.FloatBetween(0.62, 0.82);
    const dy = PLAYER_Y - this.throwOriginY;
    const disc = vy * vy + 2 * gravityY * dy;
    const flightTime = (-vy + Math.sqrt(Math.max(1, disc))) / gravityY;
    const vx = (targetX - this.chef.x) / Math.max(0.4, flightTime);

    body.setGravityY(gravityY);
    body.setVelocity(vx, vy);

    const itemData: FallingItemData = {
      def: DURIAN_DEF,
      spinSpeed: Phaser.Math.FloatBetween(-90, 90),
      ageSec: 0,
      glow,
      bouncesLeft: 1,
    };
    sprite.setData('itemData', itemData);
  }

  private spawnTehTarik(originX: number): void {
    if (!this.bossVisualActive) {
      this.chef.play(`${this.activeChefKey}-throw`);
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
      .circle(Math.round(startX), this.throwOriginY, 15, PALETTE.goldAccent, 0.34)
      .setDepth(8);

    const sprite = this.itemsGroup.create(
      Math.round(startX),
      this.throwOriginY,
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

  private updateFallingItems(dt: number, worldTimeScale: number): void {
    const dtSec = dt / 1000;
    const worldDtSec = (dt * worldTimeScale) / 1000;
    const children = this.itemsGroup.getChildren() as Phaser.Physics.Arcade.Sprite[];
    const magnetActive = !this.isEnding && this.powerUpSystem.isMagnetActive();
    const trayX = this.player.x;
    const trayY = this.player.y - 6;

    for (const item of children) {
      if (!item.active) continue;
      const data = item.getData('itemData') as FallingItemData | undefined;
      if (!data) continue;

      data.ageSec += worldDtSec;

      // Milo Dinosaur Magnet: smoothly pull nearby 'food' and 'bonus' items (NEVER 'hazard'!)
      let magnetPulled = false;
      if (magnetActive && (data.def.kind === 'food' || data.def.kind === 'bonus')) {
        const dx = trayX - item.x;
        const dy = trayY - item.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist <= MAGNET_PULL_RADIUS) {
          magnetPulled = true;
          data.curved = undefined;
          const closeness = 1 - dist / MAGNET_PULL_RADIUS;
          const pullSpeed = 230 + closeness * 210;
          item.x += (dx / dist) * pullSpeed * dtSec;
          item.y += (dy / dist) * pullSpeed * dtSec;
          const body = item.body as Phaser.Physics.Arcade.Body | null;
          if (body) {
            body.setVelocity(body.velocity.x * 0.84, Math.min(body.velocity.y, 120));
          }
        }
      }

      if (data.curved && !magnetPulled) {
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
        // Apply Hujan Lebat sideways monsoon wind to falling non-Teh-Tarik food & bonus items
        const windAccel = this.weatherSystem.getWindAccelX();
        if (
          windAccel !== 0 &&
          !magnetPulled &&
          (data.def.kind === 'food' || data.def.kind === 'bonus')
        ) {
          const body = item.body as Phaser.Physics.Arcade.Body | null;
          if (body) {
            body.velocity.x = Phaser.Math.Clamp(body.velocity.x + windAccel * worldDtSec, -175, 175);
            if (item.x < 22 && body.velocity.x < 0) {
              body.velocity.x = -body.velocity.x * 0.6;
            } else if (item.x > NATIVE_WIDTH - 22 && body.velocity.x > 0) {
              body.velocity.x = -body.velocity.x * 0.6;
            }
          }
        }

        if (data.def.key === 'rocket') {
          const body = item.body as Phaser.Physics.Arcade.Body | null;
          if (body && (body.velocity.x !== 0 || body.velocity.y !== 0)) {
            item.angle = Phaser.Math.RadToDeg(Math.atan2(body.velocity.y, body.velocity.x)) + 45;
          }
        } else {
          item.angle += data.spinSpeed * worldDtSec;
        }
        if (data.glow && data.glow.active) {
          data.glow.setPosition(Math.round(item.x), Math.round(item.y));
          data.glow.setScale(0.92 + Math.sin(data.ageSec * 9) * 0.14);
        }

        // Green-gold sparkles on bouncing Musang King Durian
        if (data.def.key === 'durian' && Math.random() < 0.4) {
          const p = this.add
            .image(item.x + Phaser.Math.Between(-6, 6), item.y - 5, 'px')
            .setTint(Math.random() < 0.55 ? 0x9be54c : PALETTE.goldAccent)
            .setScale(1.4)
            .setDepth(8);
          this.tweens.add({
            targets: p,
            y: p.y - 10,
            alpha: 0,
            duration: 240,
            onComplete: () => p.destroy(),
          });
        }

        // Fiery orange wok-hei ember trail on LV.4+ Char Kway Teow
        if (data.def.key === 'char-kway-teow' && Math.random() < 0.48) {
          const emberTint =
            Math.random() < 0.45
              ? 0xff7b1c
              : Math.random() < 0.75
                ? PALETTE.goldAccent
                : PALETTE.chiliRed;
          const ember = this.add
            .image(
              item.x + Phaser.Math.Between(-6, 6),
              item.y - 4 + Phaser.Math.Between(-3, 3),
              'px',
            )
            .setTint(emberTint)
            .setScale(Phaser.Math.FloatBetween(1.2, 1.9))
            .setDepth(8);
          this.tweens.add({
            targets: ember,
            x: ember.x + Phaser.Math.Between(-5, 5),
            y: ember.y - 12,
            alpha: 0,
            duration: 230,
            onComplete: () => ember.destroy(),
          });
        }

        // Subtle sparkles on falling power-ups, boosters & cleaning items
        if (
          (data.def.kind === 'cleaner' ||
            data.def.kind === 'powerup-magnet' ||
            data.def.kind === 'powerup-heal' ||
            data.def.kind === 'powerup-slow' ||
            data.def.kind === 'powerup-bigplate') &&
          Math.random() < (data.def.kind === 'cleaner' ? 0.52 : 0.38)
        ) {
          let tint: number;
          if (data.def.kind === 'cleaner') {
            tint = Math.random() < 0.5 ? 0x66f0ff : 0xffffff;
          } else if (data.def.kind === 'powerup-magnet') {
            tint = Math.random() < 0.55 ? PALETTE.goldAccent : 0x8f563b;
          } else if (data.def.kind === 'powerup-slow') {
            tint = Math.random() < 0.55 ? 0x66e0ff : 0xd8f8ff;
          } else if (data.def.kind === 'powerup-bigplate') {
            tint = Math.random() < 0.55 ? 0xffe066 : 0xe8eef5;
          } else {
            tint = Math.random() < 0.55 ? 0xfff6d6 : PALETTE.chiliRed;
          }
          const p = this.add
            .image(item.x + Phaser.Math.Between(-6, 6), item.y - 5, 'px')
            .setTint(tint)
            .setScale(data.def.kind === 'cleaner' ? 1.6 : 1.4)
            .setDepth(8);
          this.tweens.add({
            targets: p,
            y: p.y - 11,
            alpha: 0,
            duration: 260,
            onComplete: () => p.destroy(),
          });
        }
      }

      // Distinct hazard particle trails
      if (data.def.kind === 'hazard') {
        if (data.def.key === 'grenade') {
          // Dark green-orange spark & smoke trail on Chili Grenade
          if (Math.random() < 0.52) {
            const gTint =
              Math.random() < 0.4
                ? 0x3b6e28
                : Math.random() < 0.78
                  ? 0xff7b1c
                  : 0x54443c;
            const p = this.add
              .image(item.x + Phaser.Math.Between(-5, 5), item.y - 8, 'px')
              .setTint(gTint)
              .setScale(Phaser.Math.FloatBetween(1.3, 1.9))
              .setDepth(9);
            this.tweens.add({
              targets: p,
              x: p.x + Phaser.Math.Between(-6, 6),
              y: p.y - 10,
              alpha: 0,
              duration: 210,
              onComplete: () => p.destroy(),
            });
          }
        } else if (data.def.key === 'rocket') {
          // Bright red-gold fiery rocket exhaust jet trail opposite velocity
          if (Math.random() < 0.78) {
            const body = item.body as Phaser.Physics.Arcade.Body | null;
            const speed = body ? Math.hypot(body.velocity.x, body.velocity.y) : 1;
            const nx = body && speed > 1 ? -body.velocity.x / speed : 0;
            const ny = body && speed > 1 ? -body.velocity.y / speed : -1;
            const rTint =
              Math.random() < 0.35
                ? 0xfff8d6
                : Math.random() < 0.7
                  ? PALETTE.goldAccent
                  : PALETTE.chiliRed;
            const jet = this.add
              .image(
                item.x + nx * 11 + Phaser.Math.Between(-2, 2),
                item.y + ny * 11 + Phaser.Math.Between(-2, 2),
                'px',
              )
              .setTint(rTint)
              .setScale(Phaser.Math.FloatBetween(1.5, 2.3))
              .setDepth(9);
            this.tweens.add({
              targets: jet,
              x: jet.x + nx * 12 + Phaser.Math.Between(-3, 3),
              y: jet.y + ny * 12 + Phaser.Math.Between(-3, 3),
              alpha: 0,
              scaleX: 0.5,
              scaleY: 0.5,
              duration: 180,
              onComplete: () => jet.destroy(),
            });
          }
        } else if (data.def.key === 'flaming-wok') {
          // Blazing orange-yellow Wok Hei fire particles as the wok spins
          if (Math.random() < 0.72) {
            const wTint =
              Math.random() < 0.3
                ? 0xfff8d6
                : Math.random() < 0.65
                  ? PALETTE.goldAccent
                  : Math.random() < 0.88
                    ? 0xff7b1c
                    : PALETTE.chiliRed;
            const flame = this.add
              .image(
                item.x + Phaser.Math.Between(-8, 8),
                item.y + Phaser.Math.Between(-6, 4),
                'px',
              )
              .setTint(wTint)
              .setScale(Phaser.Math.FloatBetween(1.4, 2.2))
              .setDepth(9);
            this.tweens.add({
              targets: flame,
              x: flame.x + Phaser.Math.Between(-6, 6),
              y: flame.y - Phaser.Math.Between(10, 18),
              alpha: 0,
              duration: 210,
              onComplete: () => flame.destroy(),
            });
          }
        } else {
          // Classic Bomb / Pasar Malam Mercun spark flicker
          const isMercun = data.def.key === 'mercun';
          if (Math.random() < (isMercun ? 0.52 : 0.34)) {
            const sparkTint = isMercun
              ? Math.random() < 0.35
                ? 0xfff4c2
                : Math.random() < 0.55
                  ? PALETTE.goldAccent
                  : PALETTE.chiliRed
              : Math.random() < 0.5
                ? PALETTE.goldAccent
                : PALETTE.chiliRed;
            const spark = this.add
              .image(item.x + Phaser.Math.Between(-5, 5), item.y - 10, 'px')
              .setTint(sparkTint)
              .setScale(isMercun ? 1.5 : 1.3)
              .setDepth(9);
            this.tweens.add({
              targets: spark,
              x: spark.x + Phaser.Math.Between(-5, 5),
              y: spark.y - 9,
              alpha: 0,
              duration: 180,
              onComplete: () => spark.destroy(),
            });
          }
        }
      }

      // Cheeky Mamak Cat Oyen steals falling 'food' items near the floor (no life lost!)
      if (
        !this.isEnding &&
        this.oyenSprite &&
        this.oyenSprite.active &&
        data.def.kind === 'food' &&
        item.y >= 224 &&
        Math.hypot(item.x - this.oyenSprite.x, item.y - this.oyenSprite.y) <= 26
      ) {
        this.destroyItemWithExtras(item, data);
        audioSystem.playMeow();
        this.spawnFloatingText(Math.round(this.oyenSprite.x), 220, 'OYEN STOLE IT!', '#FF9E3D', 7);
        this.spawnBurst(this.oyenSprite.x, 236, 0xff9e3d, 5);
        continue;
      }

      if (item.y >= GROUND_MISS_Y) {
        if (data.def.key === 'durian') {
          if ((data.bouncesLeft ?? 0) > 0) {
            data.bouncesLeft = 0;
            item.y = GROUND_MISS_Y - 2;
            const body = item.body as Phaser.Physics.Arcade.Body | null;
            if (body) {
              body.setVelocity(body.velocity.x * 0.8, -215);
            }
            audioSystem.playLocked();
            this.spawnBurst(item.x, GROUND_MISS_Y - 4, 0x9be54c, 6);
            this.spawnBurst(item.x, GROUND_MISS_Y - 4, PALETTE.goldAccent, 4);
            this.spawnFloatingText(Math.round(item.x), GROUND_MISS_Y - 14, 'BOING!', '#C7F9CC', 7);
            continue;
          }
          // Second ground touch: Durian vanishes cleanly without resetting combo
          this.destroyItemWithExtras(item, data);
        } else if (data.def.kind === 'food' || data.def.kind === 'bonus') {
          this.handleFoodMiss(item, data);
        } else if (
          data.def.kind === 'cleaner' ||
          data.def.kind === 'powerup-magnet' ||
          data.def.kind === 'powerup-heal' ||
          data.def.kind === 'powerup-slow' ||
          data.def.kind === 'powerup-bigplate'
        ) {
          // Missing a cleaner or power-up cleans it up without adding dirt, resetting combo, or costing a life
          this.destroyItemWithExtras(item, data);
        } else {
          this.handleBombGroundDetonate(item, data);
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
    } else if (data.def.kind === 'cleaner') {
      this.handleCleanerCatch(item, data);
    } else if (
      data.def.kind === 'powerup-magnet' ||
      data.def.kind === 'powerup-heal' ||
      data.def.kind === 'powerup-slow' ||
      data.def.kind === 'powerup-bigplate'
    ) {
      this.handlePowerUpCatch(item, data);
    } else {
      this.handleFoodCatch(item, data);
    }
  }

  private handleCleanerCatch(item: Phaser.Physics.Arcade.Sprite, data: FallingItemData): void {
    const x = Math.round(item.x);
    const y = Math.round(item.y);
    const def = data.def;
    this.destroyItemWithExtras(item, data);

    const prevDirt = this.dirtSystem.dirt;
    const cleanAmount = def.cleanAmount ?? 30;
    const cleanRes = this.dirtSystem.cleanDirt(cleanAmount);

    // Remove proportional floor messes (or all when floor hits 0% dirt) with cyan/white soap bubbles
    if (this.floorMesses.length > 0) {
      const removeCount =
        cleanRes.dirt <= 0
          ? this.floorMesses.length
          : Math.max(
              1,
              Math.round((cleanRes.cleaned / Math.max(1, prevDirt)) * this.floorMesses.length),
            );
      this.removeFloorMesses(removeCount);
    }
    this.updateDirtVisuals();

    const prevMultiplier = this.scoreSystem.multiplier;
    const feverFactor = this.powerUpSystem.getScoreFactor();
    const rainFactor = this.weatherSystem.getScoreFactor();
    const heroFactor = this.powerUpSystem.isFeverActive()
      ? this.characterDef.bonusScoreFactor
      : 1.0;
    const result = this.scoreSystem.catchFood(
      def.points,
      def.bonusCombo,
      feverFactor * rainFactor * heroFactor,
    );
    const tieredUp = result.multiplier > prevMultiplier;

    // Happy squash-and-stretch on customer catch
    this.tweens.killTweensOf(this.player);
    this.player.setScale(1, 1);
    this.tweens.add({
      targets: this.player,
      scaleX: 1.24,
      scaleY: 0.82,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });

    audioSystem.playTehTarik();
    const cleanLabel =
      def.key === 'mop-bucket'
        ? `SPARKLE CLEAN! -${cleanAmount}%`
        : `CLEAN! -${cleanAmount}%`;
    this.spawnFloatingText(x, y - 14, cleanLabel, '#7DF9FF', 8);
    this.spawnBurst(x, y, 0x66f0ff, 9);
    this.spawnBurst(x, y - 4, 0xffffff, 7);
    this.spawnBurst(x, y - 6, PALETTE.goldAccent, 5);

    if (this.powerUpSystem.checkFeverTrigger(result.combo)) {
      this.onSambalFeverStart();
    }

    this.addXp(20, true);
    this.syncHud(result.combo > 0, tieredUp);
    this.checkPasarMalamUnlock();
    this.checkProgressionBadges();
  }

  private handlePowerUpCatch(item: Phaser.Physics.Arcade.Sprite, data: FallingItemData): void {
    const x = Math.round(item.x);
    const y = Math.round(item.y);
    const def = data.def;
    this.destroyItemWithExtras(item, data);

    const prevMultiplier = this.scoreSystem.multiplier;
    const feverFactor = this.powerUpSystem.getScoreFactor();
    const rainFactor = this.weatherSystem.getScoreFactor();
    const heroFactor = this.powerUpSystem.isFeverActive()
      ? this.characterDef.bonusScoreFactor
      : 1.0;
    const result = this.scoreSystem.catchFood(
      def.points,
      def.bonusCombo,
      feverFactor * rainFactor * heroFactor,
    );
    const tieredUp = result.multiplier > prevMultiplier;

    // Happy squash-and-stretch on customer catch
    this.tweens.killTweensOf(this.player);
    this.player.setScale(1, 1);
    this.tweens.add({
      targets: this.player,
      scaleX: 1.24,
      scaleY: 0.82,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });

    if (def.kind === 'powerup-magnet') {
      this.powerUpSystem.activateMagnet();
      audioSystem.playTehTarik();
      this.spawnFloatingText(x, y - 14, 'MILO MAGNET! 5S', PALETTE.hex.goldAccent, 9);
      this.spawnBurst(x, y, PALETTE.goldAccent, 8);
      this.spawnBurst(x, y - 4, PALETTE.woodMid, 6);
    } else if (def.kind === 'powerup-slow') {
      this.powerUpSystem.activateSlowTime();
      audioSystem.playTehTarik();
      this.spawnFloatingText(x, y - 14, 'SLOW-MO TIME!', '#9CEBFF', 9);
      this.spawnBurst(x, y, 0x66e0ff, 9);
      this.spawnBurst(x, y - 4, 0xd8f8ff, 7);
    } else if (def.kind === 'powerup-bigplate') {
      this.powerUpSystem.activateBigPlate();
      this.syncPlayerTrayHitbox();
      audioSystem.playUnlock();
      this.spawnFloatingText(x, y - 14, 'BIG PLATE!', '#FFE066', 9);
      this.spawnBurst(x, y, 0xffe066, 9);
      this.spawnBurst(x, y - 4, 0xe8eef5, 7);
    } else {
      const healRes = this.scoreSystem.healLife();
      audioSystem.playUnlock();
      if (healRes.healed) {
        this.spawnFloatingText(x, y - 14, '+1 HEART! KOPI O!', '#FFF6D6', 9);
        this.syncHud(result.combo > 0, tieredUp);
        const restoredHeart = this.heartSprites[healRes.lives - 1];
        if (restoredHeart) {
          this.tweens.killTweensOf(restoredHeart);
          restoredHeart.setDisplaySize(14, 14);
          this.tweens.add({
            targets: restoredHeart,
            displayWidth: 20,
            displayHeight: 20,
            duration: 140,
            yoyo: true,
            ease: 'Back.easeOut',
          });
        }
      } else {
        this.spawnFloatingText(x, y - 12, `KOPI O! +${result.pointsAdded}`, PALETTE.hex.goldAccent, 9);
      }
      this.spawnBurst(x, y, 0xfff6d6, 7);
      this.spawnBurst(x, y - 4, PALETTE.chiliRed, 7);
    }

    if (this.powerUpSystem.checkFeverTrigger(result.combo)) {
      this.onSambalFeverStart();
    }

    this.addXp(XP_REWARDS.powerup, true);
    this.syncHud(result.combo > 0, tieredUp);
    this.checkPasarMalamUnlock();
    storageSystem.incrementDishCount(def.key);
    this.checkProgressionBadges();
  }

  private handleFoodCatch(item: Phaser.Physics.Arcade.Sprite, data: FallingItemData): void {
    const x = Math.round(item.x);
    const y = Math.round(item.y);
    const def = data.def;
    const isBonus = def.kind === 'bonus';
    this.destroyItemWithExtras(item, data);

    const prevMultiplier = this.scoreSystem.multiplier;
    const feverFactor = this.powerUpSystem.getScoreFactor();
    const rainFactor = this.weatherSystem.getScoreFactor();
    const heroFactor =
      def.key === 'teh-tarik' || this.powerUpSystem.isFeverActive()
        ? this.characterDef.bonusScoreFactor
        : 1.0;
    const totalScoreFactor = feverFactor * rainFactor * heroFactor;
    const result = this.scoreSystem.catchFood(def.points, def.bonusCombo, totalScoreFactor);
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

    if (def.key === 'durian') {
      audioSystem.playUnlock();
      this.spawnFloatingText(x, y - 12, `MUSANG KING! +${result.pointsAdded}`, '#C7F9CC', 9);
      this.spawnBurst(x, y, 0x9be54c, 8);
      this.spawnBurst(x, y - 4, PALETTE.goldAccent, 6);
    } else if (isBonus) {
      audioSystem.playTehTarik();
      audioSystem.playVoiceTarik();
      this.spawnFloatingText(x, y - 12, `TARIK! +${result.pointsAdded}`, PALETTE.hex.goldAccent, 10);
      this.spawnBurst(x, y, PALETTE.goldAccent, 8);
      this.spawnBurst(x, y - 4, 0xfff6d6, 6);
    } else {
      audioSystem.playCatch(result.multiplier);
      const color =
        totalScoreFactor > 1
          ? PALETTE.hex.goldAccent
          : result.multiplier >= 3
            ? PALETTE.hex.goldAccent
            : result.multiplier >= 2
              ? '#FFE066'
              : PALETTE.hex.parchment;
      this.spawnFloatingText(x, y - 10, `+${result.pointsAdded}`, color);
      this.spawnBurst(x, y, PALETTE.goldAccent, 4);
      this.spawnBurst(x, y, PALETTE.parchment, 3);
    }

    if (this.powerUpSystem.checkFeverTrigger(result.combo)) {
      this.onSambalFeverStart();
    }

    this.addXp(isBonus ? XP_REWARDS.bonus : XP_REWARDS.food, true);
    this.syncHud(result.combo > 0, tieredUp);
    this.checkPasarMalamUnlock();
    storageSystem.incrementDishCount(def.key);
    this.checkProgressionBadges();

    // Check VIP Order progress for caught food items
    if (def.kind === 'food') {
      const vipRes = this.vipOrderSystem.onCatchFood(def.key);
      if (vipRes.completed) {
        this.onVipOrderCompleted(vipRes.tipPoints, vipRes.bonusCombo);
      } else if (vipRes.matched) {
        this.refreshVipOrderSlipProgress();
      }
    }
  }

  private onSambalFeverStart(): void {
    audioSystem.playVoiceFever();
    storageSystem.incrementStat('feverTriggers');
    this.checkProgressionBadges();
    this.cameras.main.shake(180, 0.006);
    this.cameras.main.flash(140, 255, 196, 56, false);

    // Boost Teh Tarik appearance immediately during the Fever window
    this.nextTehTarikAtMs = Math.min(this.nextTehTarikAtMs, this.elapsedMs + 1600);

    const bannerY = this.bossVisualActive ? 84 : 52;
    this.tweens.killTweensOf(this.feverBannerContainer);
    this.feverBannerContainer.setVisible(true);
    this.feverBannerContainer.setAlpha(1);
    this.feverBannerContainer.setY(bannerY - 12);
    this.feverBannerContainer.setScale(0.84);
    this.tweens.add({
      targets: this.feverBannerContainer,
      y: bannerY,
      scale: 1,
      duration: 180,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (this.powerUpSystem.isFeverActive()) {
          this.tweens.add({
            targets: this.feverBannerContainer,
            scale: 1.05,
            duration: 240,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      },
    });

    this.spawnBurst(NATIVE_WIDTH / 2 - 96, bannerY, PALETTE.goldAccent, 7);
    this.spawnBurst(NATIVE_WIDTH / 2 + 96, bannerY, PALETTE.chiliRed, 7);
  }

  private onSambalFeverEnd(): void {
    this.feverBorderGraphics.clear();
    this.tweens.killTweensOf(this.feverBannerContainer);
    this.tweens.add({
      targets: this.feverBannerContainer,
      alpha: 0,
      y: this.feverBannerContainer.y - 10,
      duration: 220,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.feverBannerContainer.setVisible(false);
      },
    });
  }

  private updatePowerUpVisuals(): void {
    // 1. Milo Dinosaur Magnet ring & HUD badge
    this.magnetRingGraphics.clear();
    const magnetActive = !this.isEnding && this.powerUpSystem.isMagnetActive();
    if (magnetActive) {
      const secs = this.powerUpSystem.getMagnetSecondsLeft();
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedMs * 0.015);
      const cx = Math.round(this.player.x);
      const cy = Math.round(this.player.y - 4);

      this.magnetRingGraphics.lineStyle(2, PALETTE.woodMid, 0.45 + pulse * 0.25);
      this.magnetRingGraphics.strokeCircle(cx, cy, Math.round(28 + pulse * 5));
      this.magnetRingGraphics.lineStyle(2, PALETTE.goldAccent, 0.55 + pulse * 0.3);
      this.magnetRingGraphics.strokeCircle(cx, cy, Math.round(23 + pulse * 3));

      this.magnetHudContainer.setVisible(true);
      this.magnetHudText.setText(`MAGNET ${secs.toFixed(1)}s`);
    } else {
      this.magnetHudContainer.setVisible(false);
    }

    // 2. Slow-Motion Time icy-cyan screen edge shimmer & HUD badge
    this.slowTimeBorderGraphics.clear();
    const slowTimeActive = !this.isEnding && this.powerUpSystem.isSlowTimeActive();
    if (slowTimeActive) {
      const secs = this.powerUpSystem.getSlowTimeSecondsLeft();
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedMs * 0.011);
      const outerAlpha = 0.2 + pulse * 0.16;
      const innerAlpha = 0.1 + pulse * 0.1;

      this.slowTimeBorderGraphics.lineStyle(5, 0x66e0ff, outerAlpha);
      this.slowTimeBorderGraphics.strokeRect(2, 2, NATIVE_WIDTH - 4, NATIVE_HEIGHT - 4);
      this.slowTimeBorderGraphics.lineStyle(2, 0xd8f8ff, innerAlpha);
      this.slowTimeBorderGraphics.strokeRect(6, 6, NATIVE_WIDTH - 12, NATIVE_HEIGHT - 12);

      this.slowTimeHudContainer.setVisible(true);
      this.slowTimeHudText.setText(`SLOW-MO ${secs.toFixed(1)}s`);
    } else {
      this.slowTimeHudContainer.setVisible(false);
    }

    // 3. Bigger Plate gleaming oversized silver-gold Giant Dulang Tray & HUD badge
    this.bigPlateGraphics.clear();
    const bigPlateActive = !this.isEnding && this.powerUpSystem.isBigPlateActive();
    if (bigPlateActive) {
      const secs = this.powerUpSystem.getBigPlateSecondsLeft();
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedMs * 0.016);
      const trayW =
        34 + this.characterDef.trayWidthBonus + this.powerUpSystem.getBigPlateWidthBonus() + 4;
      const halfW = Math.round(trayW / 2);
      const px = Math.round(this.player.x);
      const py = Math.round(this.player.y + 2);

      // Soft golden shimmer halo behind giant dulang
      this.bigPlateGraphics.fillStyle(0xffe066, 0.2 + pulse * 0.14);
      this.bigPlateGraphics.fillRect(px - halfW - 2, py - 5, trayW + 4, 11);

      // Dark wood/metal pixel outline
      this.bigPlateGraphics.fillStyle(PALETTE.woodOutline, 1);
      this.bigPlateGraphics.fillRect(px - halfW - 1, py - 4, trayW + 2, 9);

      // Gleaming silver-pewter tray body
      this.bigPlateGraphics.fillStyle(0xd8e2ec, 1);
      this.bigPlateGraphics.fillRect(px - halfW, py - 3, trayW, 7);

      // Golden engraved dulang rim & bottom bevel
      this.bigPlateGraphics.fillStyle(0xffe066, 1);
      this.bigPlateGraphics.fillRect(px - halfW, py - 3, trayW, 2);
      this.bigPlateGraphics.fillStyle(0x9aa8b8, 1);
      this.bigPlateGraphics.fillRect(px - halfW + 1, py + 2, trayW - 2, 2);

      // Moving white-gold specular glint across the dulang
      const glintSpan = Math.max(8, trayW - 14);
      const glintX =
        px - halfW + 4 + Math.round(((Math.sin(this.elapsedMs * 0.008) + 1) * 0.5) * glintSpan);
      this.bigPlateGraphics.fillStyle(0xffffff, 0.85);
      this.bigPlateGraphics.fillRect(glintX, py - 2, 6, 3);

      this.bigPlateHudContainer.setVisible(true);
      this.bigPlateHudText.setText(`BIG PLATE ${secs.toFixed(1)}s`);
    } else {
      this.bigPlateHudContainer.setVisible(false);
    }

    // Stack all active top-center status pills cleanly so they NEVER overlap
    const activePills: Phaser.GameObjects.Container[] = [];
    if (magnetActive) activePills.push(this.magnetHudContainer);
    if (slowTimeActive) activePills.push(this.slowTimeHudContainer);
    if (bigPlateActive) activePills.push(this.bigPlateHudContainer);
    if (!this.isEnding && this.weatherSystem.isRaining()) activePills.push(this.rainHudContainer);

    activePills.forEach((pill, idx) => {
      pill.setPosition(212, 20 + idx * 20);
    });

    // 4. Sambal Fever pulsing golden-chili border glow & non-overlapping banner Y
    this.feverBorderGraphics.clear();
    if (!this.isEnding && this.powerUpSystem.isFeverActive()) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedMs * 0.014);
      const outerAlpha = 0.28 + pulse * 0.22;
      const innerAlpha = 0.16 + pulse * 0.16;

      this.feverBorderGraphics.lineStyle(6, PALETTE.chiliRed, outerAlpha);
      this.feverBorderGraphics.strokeRect(3, 3, NATIVE_WIDTH - 6, NATIVE_HEIGHT - 6);
      this.feverBorderGraphics.lineStyle(3, PALETTE.goldAccent, innerAlpha);
      this.feverBorderGraphics.strokeRect(7, 7, NATIVE_WIDTH - 14, NATIVE_HEIGHT - 14);

      const targetBannerY = this.bossVisualActive ? 84 : 52;
      if (Math.abs(this.feverBannerContainer.y - targetBannerY) > 1) {
        this.feverBannerContainer.setY(
          Phaser.Math.Linear(this.feverBannerContainer.y, targetBannerY, 0.2),
        );
      }
      this.feverBannerText.setText(
        `SAMBAL FEVER! 2X  ${this.powerUpSystem.getFeverSecondsLeft().toFixed(1)}s`,
      );
    }
  }

  private handleFoodMiss(item: Phaser.Physics.Arcade.Sprite, data: FallingItemData): void {
    const x = Math.round(item.x);
    this.destroyItemWithExtras(item, data);

    if (this.isEnding) {
      return;
    }

    // Missing food resets combo & adds floor dirt (filling to 100% triggers KEDAI TOO DIRTY!)
    this.scoreSystem.missFood();
    this.powerUpSystem.checkFeverTrigger(0);
    audioSystem.playMiss();
    this.spawnFloatingText(x, GROUND_MISS_Y - 12, 'MISS!', PALETTE.hex.parchmentShade, 7);

    const dirtRes = this.dirtSystem.addMissDirt();
    this.spawnFloorMess(
      Phaser.Math.Clamp(x, 26, NATIVE_WIDTH - 26),
      Phaser.Math.Between(246, 262),
      dirtRes.dirt >= 40,
    );
    this.updateDirtVisuals();
    this.syncHud(false, false);

    if (dirtRes.isFull) {
      this.spawnFloatingText(NATIVE_WIDTH / 2, 132, 'KEDAI TOO DIRTY!', PALETTE.hex.chiliRed, 11);
      this.cameras.main.shake(260, 0.014);
      audioSystem.playBombHit(0.9);
      this.endRun('dirty');
    }
  }

  private updateDirtVisuals(): void {
    if (!this.dirtBarFill || !this.dirtLabelText) {
      return;
    }

    const dirt = this.dirtSystem.dirt;
    const ratio = Phaser.Math.Clamp(this.dirtSystem.ratio, 0, 1);
    const fillW = Math.round(82 * ratio);
    const isDanger = this.dirtSystem.isDanger;

    this.dirtLabelText.setColor(isDanger ? PALETTE.hex.chiliRed : PALETTE.hex.woodDark);
    this.dirtBarFill.clear();

    if (fillW > 0) {
      let baseColor: number;
      let topColor: number;
      if (dirt < 30) {
        baseColor = 0x6b8e23;
        topColor = 0x8fb339;
      } else if (dirt < 55) {
        baseColor = 0x8b5a2b;
        topColor = 0xa8743c;
      } else if (dirt < 70) {
        baseColor = 0xe67e22;
        topColor = 0xf39c12;
      } else {
        baseColor = PALETTE.chiliRed;
        topColor = 0xff5e4d;
      }

      this.dirtBarFill.fillStyle(baseColor, 1);
      this.dirtBarFill.fillRect(43, 6, fillW, 7);
      this.dirtBarFill.fillStyle(topColor, 1);
      this.dirtBarFill.fillRect(43, 6, fillW, 3);
    }

    if (this.floorGrimeOverlay) {
      this.floorGrimeOverlay.clear();
      if (ratio > 0) {
        const grimeAlpha = Number((ratio * 0.22).toFixed(3));
        this.floorGrimeOverlay.fillStyle(0x4a3418, grimeAlpha);
        this.floorGrimeOverlay.fillRect(0, 196, NATIVE_WIDTH, NATIVE_HEIGHT - 196);
      }
    }
  }

  private updateDirtDangerPulse(): void {
    if (!this.dirtBarFill || !this.dirtLabelText) {
      return;
    }
    if (this.dirtSystem.isDanger && !this.isEnding) {
      const pulse = 0.65 + 0.35 * Math.sin(this.elapsedMs * 0.014);
      this.dirtBarFill.setAlpha(pulse);
      this.dirtLabelText.setAlpha(0.75 + 0.25 * Math.sin(this.elapsedMs * 0.014));
    } else {
      if (this.dirtBarFill.alpha !== 1) {
        this.dirtBarFill.setAlpha(1);
      }
      if (this.dirtLabelText.alpha !== 1) {
        this.dirtLabelText.setAlpha(1);
      }
    }
  }

  private spawnFloorMess(x: number, y: number, withFly: boolean): void {
    const container = this.add.container(x, y).setDepth(4);
    const g = this.add.graphics();
    const variant = Phaser.Math.Between(0, 3);

    if (variant === 0) {
      // Spilled curry/sambal puddle + rice crumbs
      g.fillStyle(PALETTE.woodOutline, 0.7);
      g.fillEllipse(0, 1, 20, 8);
      g.fillStyle(0xb84a14, 0.95);
      g.fillEllipse(0, 0, 18, 7);
      g.fillStyle(0xd93829, 0.9);
      g.fillRect(-5, -2, 8, 3);
      g.fillStyle(0xf4b41b, 0.9);
      g.fillRect(3, -1, 4, 2);
      // Scattered white rice crumbs
      g.fillStyle(0xfff8e7, 1);
      g.fillRect(-7, -2, 2, 1);
      g.fillRect(-2, 1, 2, 1);
      g.fillRect(5, 1, 2, 1);
      g.fillRect(1, -3, 2, 1);
    } else if (variant === 1) {
      // Broken ceramic plate shards
      g.fillStyle(PALETTE.woodOutline, 0.8);
      g.fillRect(-9, -3, 7, 5);
      g.fillRect(-1, -1, 8, 5);
      g.fillRect(3, -5, 5, 4);
      g.fillStyle(0xf2efe6, 1);
      g.fillRect(-8, -2, 5, 3);
      g.fillRect(0, 0, 6, 3);
      g.fillRect(4, -4, 3, 2);
      // Teal kopitiam rim accent
      g.fillStyle(0x3a9d8f, 1);
      g.fillRect(-8, -2, 5, 1);
      g.fillRect(0, 2, 6, 1);
    } else if (variant === 2) {
      // Squashed roti/satay scraps
      g.fillStyle(PALETTE.woodOutline, 0.75);
      g.fillEllipse(-1, 1, 18, 7);
      g.fillStyle(0xd9a05b, 1);
      g.fillEllipse(-1, 0, 16, 5);
      g.fillStyle(0x8f563b, 1);
      g.fillRect(-6, -1, 5, 2);
      g.fillRect(1, 0, 4, 2);
      // Little wooden satay skewer poking out
      g.fillStyle(0xe4cca0, 1);
      g.fillRect(4, -3, 6, 1);
      g.fillStyle(0x6b3a1c, 1);
      g.fillRect(2, -4, 3, 3);
    } else {
      // Spilled noodle mess (yellow mee + sambal + scallion specks)
      g.fillStyle(PALETTE.woodOutline, 0.75);
      g.fillEllipse(0, 1, 19, 8);
      g.fillStyle(0xf4c430, 1);
      g.fillRect(-7, -2, 6, 2);
      g.fillRect(-3, 0, 7, 2);
      g.fillRect(2, -2, 5, 2);
      g.fillRect(-5, 2, 8, 1);
      g.fillStyle(0xd93829, 1);
      g.fillRect(-2, -1, 4, 2);
      g.fillStyle(0x4e9f3d, 1);
      g.fillRect(-6, 0, 2, 1);
      g.fillRect(4, 1, 2, 1);
    }

    container.add(g);

    // Tiny buzzing pixel fly orbiting above the mess when dirt >= 40
    if (withFly) {
      const fly = this.add.graphics();
      fly.fillStyle(PALETTE.woodOutline, 1);
      fly.fillRect(-1, -1, 2, 2);
      fly.fillStyle(0xd8f8ff, 0.85);
      fly.fillRect(-2, -2, 1, 1);
      fly.fillRect(1, -2, 1, 1);
      fly.setPosition(-4, -9);
      container.add(fly);

      this.tweens.add({
        targets: fly,
        x: 5,
        duration: Phaser.Math.Between(360, 540),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: fly,
        y: -14,
        duration: Phaser.Math.Between(240, 380),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    container.setScale(0.4);
    this.tweens.add({
      targets: container,
      scaleX: 1,
      scaleY: 1,
      duration: 160,
      ease: 'Back.easeOut',
    });

    this.floorMesses.push(container);
  }

  private removeFloorMesses(count: number): void {
    const toRemove = Math.min(count, this.floorMesses.length);
    for (let i = 0; i < toRemove; i++) {
      const mess = this.floorMesses.shift();
      if (!mess || !mess.active) continue;
      const mx = mess.x;
      const my = mess.y;
      this.spawnBurst(mx, my - 2, 0x66f0ff, 5);
      this.spawnBurst(mx, my - 4, 0xffffff, 4);
      this.tweens.killTweensOf(mess);
      this.tweens.add({
        targets: mess,
        scaleX: 0.2,
        scaleY: 0.2,
        alpha: 0,
        duration: 180,
        ease: 'Quad.easeIn',
        onComplete: () => mess.destroy(),
      });
    }
  }

  private clearFloorForLevelUp(): void {
    const hadMess = this.dirtSystem.dirt > 0 || this.floorMesses.length > 0;
    this.dirtSystem.reset();
    if (this.floorMesses.length > 0) {
      this.removeFloorMesses(this.floorMesses.length);
    }
    if (hadMess) {
      // Sparkling cyan-white soap bubble wave across the floor on level up
      for (let i = 0; i < 6; i++) {
        const bx = 56 + i * 74;
        const by = 252 + (i % 2 === 0 ? -4 : 4);
        this.spawnBurst(bx, by, 0x66f0ff, 5);
        this.spawnBurst(bx, by - 4, 0xffffff, 4);
      }
    }
    this.updateDirtVisuals();
  }

  private handleBombGroundDetonate(
    item: Phaser.Physics.Arcade.Sprite,
    data: FallingItemData,
  ): void {
    const x = Math.round(item.x);
    const y = GROUND_MISS_Y - 4;
    const hazardKey = data.def.key;
    this.destroyItemWithExtras(item, data);

    if (this.isEnding) {
      return;
    }

    audioSystem.playBombHit(0.5);
    this.cameras.main.shake(90, 0.004);
    this.spawnBombExplosion(x, y, false, hazardKey);
  }

  private handleBombHit(item: Phaser.Physics.Arcade.Sprite, data: FallingItemData): void {
    const x = Math.round(item.x);
    const y = Math.round(item.y);
    const hazardKey = data.def.key;
    this.destroyItemWithExtras(item, data);

    const result = this.scoreSystem.hitBomb();
    this.powerUpSystem.checkFeverTrigger(0);
    this.invulnUntil = this.elapsedMs + INVULN_DURATION_MS;
    this.hurtAnimUntil = this.elapsedMs + 340;
    this.player.play(`${this.characterId}-hurt`);
    audioSystem.playBombHit(1.0);
    audioSystem.playVoiceAduh();

    this.cameras.main.shake(220, 0.014);
    this.cameras.main.flash(110, 255, 110, 40, false);
    this.spawnBombExplosion(x, y, true, hazardKey);
    this.spawnFloatingText(x, y - 16, 'BOOM! -1', PALETTE.hex.chiliRed, 9);
    this.syncHud(false, false);

    if (result.isGameOver) {
      this.endRun();
    }
  }

  private spawnBombExplosion(
    x: number,
    y: number,
    isDirectHit: boolean,
    hazardKey: string,
  ): void {
    const isMercun = hazardKey === 'mercun';
    const isGrenade = hazardKey === 'grenade';
    const isRocket = hazardKey === 'rocket';
    const isFlamingWok = hazardKey === 'flaming-wok';
    const scale = isDirectHit ? 1.15 : 0.82;

    // 1. Temporary pixel scorch mark on floor
    const scorchY = isDirectHit ? Math.min(GROUND_MISS_Y - 2, y + 12) : GROUND_MISS_Y - 2;
    const scorch = this.add.graphics().setDepth(3);
    scorch.fillStyle(PALETTE.woodOutline, 0.45);
    scorch.fillEllipse(x, scorchY, Math.round(28 * scale), Math.round(9 * scale));
    scorch.fillStyle(0x1a0e09, 0.35);
    scorch.fillEllipse(x, scorchY, Math.round(16 * scale), Math.round(5 * scale));
    this.tweens.add({
      targets: scorch,
      alpha: 0,
      duration: 1800,
      delay: 350,
      ease: 'Quad.easeIn',
      onComplete: () => scorch.destroy(),
    });

    // 2. Jagged 16-bit starburst blast ring
    const blastRing = this.add.graphics().setPosition(x, y).setDepth(23);
    const ringFill = isMercun || isRocket ? PALETTE.chiliRed : isFlamingWok ? 0xff9224 : 0xff7b1c;
    drawStarburstBadge(
      blastRing,
      0,
      0,
      Math.round(18 * scale),
      ringFill,
      PALETTE.woodOutline,
      PALETTE.goldAccent,
    );
    blastRing.setScale(0.35);
    this.tweens.add({
      targets: blastRing,
      scaleX: 1.55,
      scaleY: 1.55,
      alpha: 0,
      angle: isMercun || isRocket ? 35 : 22,
      duration: isDirectHit ? 260 : 210,
      ease: 'Cubic.easeOut',
      onComplete: () => blastRing.destroy(),
    });

    // 3. White-hot -> gold fireball flash core
    const core = this.add.graphics().setPosition(x, y).setDepth(24);
    core.fillStyle(0xfff8d6, 1);
    core.fillCircle(0, 0, Math.round(11 * scale));
    core.fillStyle(PALETTE.goldAccent, 0.9);
    core.fillCircle(0, 0, Math.round(15 * scale));
    core.fillStyle(0xfff8d6, 1);
    core.fillCircle(0, 0, Math.round(8 * scale));
    core.setScale(0.4);
    this.tweens.add({
      targets: core,
      scaleX: 1.35,
      scaleY: 1.35,
      alpha: 0,
      duration: 190,
      ease: 'Quad.easeOut',
      onComplete: () => core.destroy(),
    });

    // 4. Chunky rising pixel smoke clouds (extra smoky explosion for Chili Grenades!)
    const smokeCount = isGrenade ? (isDirectHit ? 11 : 8) : isDirectHit ? 7 : 5;
    for (let i = 0; i < smokeCount; i++) {
      const ox = Phaser.Math.Between(-14, 14) * scale;
      const oy = Phaser.Math.Between(-10, 6) * scale;
      const radius = Phaser.Math.Between(isGrenade ? 6 : 5, isGrenade ? 11 : 9) * scale;
      const smokeColor = isGrenade
        ? i % 3 === 0
          ? 0x3b4d32
          : i % 2 === 0
            ? 0x423a35
            : 0x736960
        : i % 2 === 0
          ? 0x54443c
          : 0x8c7b70;
      const puff = this.add.graphics().setPosition(x + ox, y + oy).setDepth(21);
      puff.fillStyle(PALETTE.woodOutline, 0.85);
      puff.fillCircle(0, 0, radius + 1.5);
      puff.fillStyle(smokeColor, 0.9);
      puff.fillCircle(0, 0, radius);
      puff.setScale(0.5);
      this.tweens.add({
        targets: puff,
        x: puff.x + Phaser.Math.Between(-16, 16),
        y: puff.y - Phaser.Math.Between(14, isGrenade ? 32 : 26),
        scaleX: isGrenade ? 1.45 : 1.3,
        scaleY: isGrenade ? 1.45 : 1.3,
        alpha: 0,
        duration: Phaser.Math.Between(380, isGrenade ? 600 : 520),
        delay: i * 16,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }

    // 5. Radial fiery sparks & embers
    const sparkCount = isRocket || isFlamingWok ? (isDirectHit ? 20 : 14) : isDirectHit ? 16 : 11;
    const sparkPalette =
      isMercun || isRocket
        ? [PALETTE.chiliRed, PALETTE.goldAccent, 0xfff8d6, 0xff4d4d]
        : isFlamingWok
          ? [0xff7b1c, PALETTE.goldAccent, 0xfff8d6, PALETTE.chiliRed]
          : [PALETTE.chiliRed, 0xff8c24, PALETTE.goldAccent, 0xfff8d6];
    for (let i = 0; i < sparkCount; i++) {
      const tint = sparkPalette[i % sparkPalette.length];
      const spark = this.add
        .image(x, y, 'px')
        .setTint(tint)
        .setScale(Phaser.Math.FloatBetween(1.4, 2.4) * scale)
        .setDepth(25);
      const angle = (Math.PI * 2 * i) / sparkCount + Phaser.Math.FloatBetween(-0.25, 0.25);
      const dist = Phaser.Math.Between(16, isDirectHit ? 38 : 28);
      this.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist - 4,
        alpha: 0,
        scaleX: 0.4,
        scaleY: 0.4,
        duration: Phaser.Math.Between(240, 380),
        ease: 'Cubic.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }

  private endRun(reason: 'lives' | 'dirty' = 'lives'): void {
    if (this.isEnding) {
      return;
    }
    this.isEnding = true;
    audioSystem.setBossTempo(false);

    const elapsedSeconds = this.elapsedMs / 1000;
    const score = this.scoreSystem.score;
    const { bestScore, isNewBest } = storageSystem.recordScore(this.mode, score);

    let newlyUnlockedPasarMalam = this.unlockedPasarMalamThisRun;
    if (this.mode === 'mamak' && !newlyUnlockedPasarMalam && shouldUnlockPasarMalam(score, elapsedSeconds)) {
      newlyUnlockedPasarMalam = storageSystem.unlockPasarMalam();
      this.unlockedPasarMalamThisRun = newlyUnlockedPasarMalam;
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
      levelReached: this.currentLevel,
      gameOverReason: reason,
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
          : PALETTE.goldAccent;

    const accentRing = mult >= 5 ? PALETTE.goldAccent : PALETTE.chiliRed;
    drawStarburstBadge(this.comboBadgeBg, 0, 0, 12, fillColor, PALETTE.woodOutline, accentRing);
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
    const ratio = 1 - remaining / this.dashCooldownMs;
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
        this.chefY - 26 + Phaser.Math.Between(-4, 4),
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
    const xpProgress = getXpProgressForTotal(this.totalXp);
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
      pasarMalamUnlocked: storageSystem.isPasarMalamUnlocked(),
      magnetActive: this.powerUpSystem.isMagnetActive(),
      feverActive: this.powerUpSystem.isFeverActive(),
      slowTimeActive: this.powerUpSystem.isSlowTimeActive(),
      bigPlateActive: this.powerUpSystem.isBigPlateActive(),
      selectedCharacter: this.characterId,
      raining: this.weatherSystem.isRaining(),
      vipOrderActive: this.vipOrderSystem.getActiveOrder() !== null,
      oyenActive: this.oyenSprite !== null && this.oyenSprite.active,
      level: this.currentLevel,
      chefName: getLevelConfig(this.currentLevel, this.mode).chefName,
      xp: Math.round(this.totalXp),
      xpRatio: Number(xpProgress.ratio.toFixed(3)),
      restaurantName: this.currentRestaurantName,
      dirt: this.dirtSystem.dirt,
    });
  }
}
