import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import { PLAYABLE_CHARACTERS } from '../systems/CharacterSystem';
import { CHEF_KEYS } from '../systems/LevelSystem';
import { FONT_FAMILY, NATIVE_HEIGHT, NATIVE_WIDTH, PALETTE, setDebugState } from '../types/game';

const AUDIO_ASSETS = [
  'bgm-mamak',
  'bgm-pasar-malam',
  'sfx-catch',
  'sfx-teh-tarik',
  'sfx-dash',
  'sfx-miss',
  'sfx-bomb',
  'sfx-boss-warning',
  'sfx-button',
  'sfx-locked',
  'sfx-unlock',
  'sfx-gameover',
  'sfx-meow',
  'voice-order',
  'voice-tarik',
  'voice-amuk',
  'voice-aduh',
  'voice-fever',
  'voice-tip',
  'voice-story-mamak-1',
  'voice-story-mamak-2',
  'voice-story-mamak-3',
  'voice-story-pasar-1',
  'voice-story-pasar-2',
] as const;

const ITEM_SPRITES = [
  'roti-canai',
  'nasi-lemak',
  'satay',
  'karipap',
  'teh-tarik',
  'bomb',
  'ramly-burger',
  'apam-balik',
  'cendol',
  'keropok-lekor',
  'mercun',
  'milo-dino',
  'kopi-o',
  'slow-time',
  'big-plate',
  'durian',
  'kuih-lapis',
  'roti-tissue',
  'char-kway-teow',
  'grenade',
  'rocket',
  'flaming-wok',
  'broom',
  'mop-bucket',
  'heart',
] as const;

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    setDebugState({ scene: 'BootScene' });

    const cx = Math.floor(NATIVE_WIDTH / 2);
    const cy = Math.floor(NATIVE_HEIGHT / 2);

    this.add
      .text(cx, cy - 16, 'MAMAK MANIA', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const barBg = this.add.graphics();
    barBg.fillStyle(PALETTE.woodDark, 1);
    barBg.fillRect(cx - 80, cy + 4, 160, 12);

    const barFill = this.add.graphics();
    this.load.on('progress', (value: number) => {
      barFill.clear();
      barFill.fillStyle(PALETTE.goldAccent, 1);
      barFill.fillRect(cx - 78, cy + 6, Math.round(156 * value), 8);
    });

    // Backgrounds (480x270)
    this.load.image('bg-mamak-day', 'assets/backgrounds/bg-mamak-day.png');
    this.load.image('bg-pasar-malam', 'assets/backgrounds/bg-pasar-malam.png');
    this.load.image('bg-kopitiam-lv2', 'assets/backgrounds/bg-kopitiam-lv2.png');
    this.load.image('bg-hawker-lv3', 'assets/backgrounds/bg-hawker-lv3.png');
    this.load.image('bg-wokhei-lv4', 'assets/backgrounds/bg-wokhei-lv4.png');

    // Character spritesheets (4 escalating Malaysian Chefs + playable heroes + Oyen)
    this.load.spritesheet('chef', 'assets/sprites/chef-sheet.png', {
      frameWidth: 48,
      frameHeight: 64,
    });
    this.load.spritesheet('chef-leha', 'assets/sprites/chef-leha-sheet.png', {
      frameWidth: 48,
      frameHeight: 64,
    });
    this.load.spritesheet('chef-raju', 'assets/sprites/chef-raju-sheet.png', {
      frameWidth: 48,
      frameHeight: 64,
    });
    this.load.spritesheet('chef-sifu', 'assets/sprites/chef-sifu-sheet.png', {
      frameWidth: 48,
      frameHeight: 64,
    });
    this.load.spritesheet('customer', 'assets/sprites/customer-sheet.png', {
      frameWidth: 48,
      frameHeight: 56,
    });
    this.load.spritesheet('anep', 'assets/sprites/anep-sheet.png', {
      frameWidth: 48,
      frameHeight: 56,
    });
    this.load.spritesheet('uncle', 'assets/sprites/uncle-sheet.png', {
      frameWidth: 48,
      frameHeight: 56,
    });
    this.load.spritesheet('oyen', 'assets/sprites/oyen-sheet.png', {
      frameWidth: 36,
      frameHeight: 28,
    });

    // Individual 28x28 food, hazard, and HUD sprites
    for (const key of ITEM_SPRITES) {
      this.load.image(key, `assets/sprites/${key}.png`);
    }

    // ElevenLabs generated BGM & SFX audio assets
    for (const key of AUDIO_ASSETS) {
      this.load.audio(key, `assets/audio/${key}.mp3`);
    }
  }

  create(): void {
    audioSystem.attachSoundManager(this.sound);
    this.createPixelParticleTexture();
    this.createAnimations();
    this.scene.start('TitleScene');
  }

  private createPixelParticleTexture(): void {
    if (this.textures.exists('px')) {
      return;
    }
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 2, 2);
    g.generateTexture('px', 2, 2);
    g.destroy();
  }

  private createAnimations(): void {
    for (const chefKey of CHEF_KEYS) {
      if (!this.anims.exists(`${chefKey}-idle`)) {
        this.anims.create({
          key: `${chefKey}-idle`,
          frames: [{ key: chefKey, frame: 0 }],
          frameRate: 4,
          repeat: -1,
        });
      }
      if (!this.anims.exists(`${chefKey}-walk`)) {
        this.anims.create({
          key: `${chefKey}-walk`,
          frames: [
            { key: chefKey, frame: 0 },
            { key: chefKey, frame: 1 },
          ],
          frameRate: 6,
          repeat: -1,
        });
      }
      if (!this.anims.exists(`${chefKey}-throw`)) {
        this.anims.create({
          key: `${chefKey}-throw`,
          frames: [{ key: chefKey, frame: 2 }],
          frameRate: 8,
          repeat: 0,
        });
      }
      if (!this.anims.exists(`${chefKey}-angry`)) {
        this.anims.create({
          key: `${chefKey}-angry`,
          frames: [{ key: chefKey, frame: 3 }],
          frameRate: 8,
          repeat: -1,
        });
      }
    }

    for (const charDef of PLAYABLE_CHARACTERS) {
      const key = charDef.spriteKey;
      if (!this.anims.exists(`${key}-idle`)) {
        this.anims.create({
          key: `${key}-idle`,
          frames: [{ key, frame: 0 }],
          frameRate: 4,
          repeat: -1,
        });
      }
      if (!this.anims.exists(`${key}-run`)) {
        this.anims.create({
          key: `${key}-run`,
          frames: [
            { key, frame: 0 },
            { key, frame: 1 },
          ],
          frameRate: 10,
          repeat: -1,
        });
      }
      if (!this.anims.exists(`${key}-dash`)) {
        this.anims.create({
          key: `${key}-dash`,
          frames: [{ key, frame: 2 }],
          frameRate: 8,
          repeat: 0,
        });
      }
      if (!this.anims.exists(`${key}-hurt`)) {
        this.anims.create({
          key: `${key}-hurt`,
          frames: [{ key, frame: 3 }],
          frameRate: 8,
          repeat: 0,
        });
      }
    }

    if (!this.anims.exists('oyen-trot')) {
      this.anims.create({
        key: 'oyen-trot',
        frames: [
          { key: 'oyen', frame: 0 },
          { key: 'oyen', frame: 1 },
        ],
        frameRate: 6,
        repeat: -1,
      });
    }
  }
}
