import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import { type CharacterId, getCharacterDef } from '../systems/CharacterSystem';
import { storageSystem } from '../systems/StorageSystem';
import { getStoryBeats, type StoryBeat } from '../systems/StorySystem';
import {
  FONT_FAMILY,
  type GameMode,
  NATIVE_HEIGHT,
  NATIVE_WIDTH,
  PALETTE,
  setDebugState,
} from '../types/game';
import { createWoodButton, createWoodPanel, type WoodButtonHandle } from '../ui/WoodPanel';

export interface StoryIntroSceneData {
  mode?: GameMode;
  forceReplay?: boolean;
}

const PORTRAIT_CENTER_X = 64;
const PORTRAIT_CENTER_Y = 205;
const TYPEWRITER_DELAY_MS = 22;

export class StoryIntroScene extends Phaser.Scene {
  private mode: GameMode = 'mamak';
  private selectedChar: CharacterId = 'customer';
  private beats: StoryBeat[] = [];
  private beatIndex = 0;

  private transitioning = false;
  private isTyping = false;
  private fullText = '';
  private typedCount = 0;
  private typewriterTimer?: Phaser.Time.TimerEvent;

  private showcaseContainer!: Phaser.GameObjects.Container;
  private portraitSprite!: Phaser.GameObjects.Sprite;
  private speakerText!: Phaser.GameObjects.Text;
  private voiceWaveGraphics!: Phaser.GameObjects.Graphics;
  private bodyText!: Phaser.GameObjects.Text;
  private pageText!: Phaser.GameObjects.Text;
  private pageDotsGraphics!: Phaser.GameObjects.Graphics;
  private muteButton!: WoodButtonHandle;
  private nextButton!: WoodButtonHandle;
  private makanButton!: WoodButtonHandle;
  private voiceWaveTime = 0;

  constructor() {
    super('StoryIntroScene');
  }

  init(data?: StoryIntroSceneData): void {
    this.mode = data?.mode === 'pasar-malam' ? 'pasar-malam' : 'mamak';
  }

  create(): void {
    this.beatIndex = 0;
    this.transitioning = false;
    this.isTyping = false;
    this.fullText = '';
    this.typedCount = 0;
    this.typewriterTimer = undefined;

    this.selectedChar = storageSystem.getSelectedCharacter();
    const heroDef = getCharacterDef(this.selectedChar);
    this.beats = getStoryBeats(this.mode, heroDef.name);

    setDebugState({
      scene: 'StoryIntroScene',
      mode: this.mode,
      paused: false,
      selectedCharacter: this.selectedChar,
      muted: audioSystem.isMuted(),
    });

    // Mode-matched backdrop + warm dark vignette
    const bgKey = this.mode === 'pasar-malam' ? 'bg-pasar-malam' : 'bg-mamak-day';
    this.add.image(0, 0, bgKey).setOrigin(0, 0).setDepth(0);

    const vignette = this.add.graphics().setDepth(1);
    vignette.fillStyle(0x1a0e09, 0.58);
    vignette.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    // Top-left carved-wood chapter pill
    createWoodPanel(this, 18, 9, 132, 22, {
      fillColor: this.mode === 'pasar-malam' ? PALETTE.indigoMid : PALETTE.woodDark,
      rivets: false,
    }).setDepth(10);

    this.add
      .text(84, 20, this.mode === 'pasar-malam' ? 'PASAR MALAM' : 'MAMAK STORY', {
        fontFamily: FONT_FAMILY,
        fontSize: '7px',
        color: PALETTE.hex.goldAccent,
        stroke: PALETTE.hex.woodOutline,
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Top-right mute toggle + SKIP >> button
    this.muteButton = createWoodButton(this, {
      x: 364,
      y: 20,
      width: 40,
      height: 22,
      label: audioSystem.isMuted() ? 'OFF' : 'SFX',
      fontSize: 7,
      variant: 'wood',
      depth: 14,
      silent: true,
      onClick: () => {
        const muted = audioSystem.toggleMute();
        this.muteButton.setLabel(muted ? 'OFF' : 'SFX');
        setDebugState({ muted });
        if (!muted) {
          const currentBeat = this.beats[this.beatIndex];
          if (currentBeat) {
            audioSystem.playStoryVoice(currentBeat.voiceKey);
          }
        } else {
          audioSystem.stopVoice();
        }
      },
    });

    createWoodButton(this, {
      x: 428,
      y: 20,
      width: 80,
      height: 22,
      label: 'SKIP >>',
      fontSize: 7,
      variant: 'wood',
      depth: 14,
      silent: true,
      onClick: () => this.skipToGame(),
    });

    // Subtle warm stage aura behind upper-center showcase sprites
    const stageGlow = this.add.graphics().setDepth(4);
    const auraColor = this.mode === 'pasar-malam' ? 0x8b6be8 : PALETTE.goldAccent;
    stageGlow.fillStyle(auraColor, 0.14);
    stageGlow.fillEllipse(NATIVE_WIDTH / 2, 98, 250, 64);
    stageGlow.fillStyle(0xfff3c4, 0.12);
    stageGlow.fillEllipse(NATIVE_WIDTH / 2, 98, 178, 42);

    this.showcaseContainer = this.add.container(0, 0).setDepth(6);

    // Bottom Stardew Valley carved-wood & parchment dialogue box
    createWoodPanel(this, 18, 156, 444, 98, {
      fillColor: PALETTE.parchment,
      rivets: true,
    }).setDepth(10);

    // Left carved-wood Portrait Frame
    createWoodPanel(this, 28, 166, 72, 78, {
      fillColor: PALETTE.parchmentShade,
      rivets: false,
    }).setDepth(11);

    // Portrait sprite cleanly cropped inside the portrait frame interior
    const portraitMaskGraphics = this.make.graphics({ x: 0, y: 0 });
    portraitMaskGraphics.fillStyle(0xffffff, 1);
    portraitMaskGraphics.fillRect(34, 172, 60, 66);
    const portraitMask = portraitMaskGraphics.createGeometryMask();

    this.portraitSprite = this.add
      .sprite(PORTRAIT_CENTER_X, PORTRAIT_CENTER_Y, 'chef', 0)
      .setDepth(12)
      .setMask(portraitMask);

    // Speaker nameplate + subtle animated voice-over wave bars
    this.speakerText = this.add
      .text(112, 173, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(0, 0.5)
      .setDepth(12);

    this.voiceWaveGraphics = this.add.graphics().setDepth(12);
    this.voiceWaveTime = 0;

    // Typewriter dialogue body
    this.bodyText = this.add
      .text(112, 186, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '7px',
        color: PALETTE.hex.woodOutline,
        lineSpacing: 6,
        wordWrap: { width: 336 },
      })
      .setOrigin(0, 0)
      .setDepth(12);

    // Bottom-left page indicator text + pixel dots
    this.pageText = this.add
      .text(112, 238, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '7px',
        color: PALETTE.hex.woodDark,
      })
      .setOrigin(0, 0.5)
      .setDepth(12);

    this.pageDotsGraphics = this.add.graphics().setDepth(12);

    // Interactive click zone over the dialogue box (below action buttons at depth 14)
    this.add
      .zone(18 + 222, 156 + 49, 444, 98)
      .setDepth(13)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.advanceOrFinish());

    // Bottom-right NEXT > and pandan-green MAKAN! buttons
    this.nextButton = createWoodButton(this, {
      x: 404,
      y: 235,
      width: 94,
      height: 22,
      label: 'NEXT >',
      fontSize: 7,
      variant: 'gold',
      depth: 14,
      silent: true,
      onClick: () => this.advanceOrFinish(),
    });

    this.makanButton = createWoodButton(this, {
      x: 404,
      y: 235,
      width: 94,
      height: 22,
      label: 'MAKAN!',
      fontSize: 7,
      variant: 'pandan',
      depth: 14,
      silent: true,
      onClick: () => this.advanceOrFinish(),
    });

    // Keyboard controls
    this.input.keyboard?.on('keydown-SPACE', () => this.advanceOrFinish());
    this.input.keyboard?.on('keydown-ENTER', () => this.advanceOrFinish());
    this.input.keyboard?.on('keydown-ESC', () => this.skipToGame());

    audioSystem.setBgmDucking(true);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stopTypewriter();
      audioSystem.stopVoice();
      audioSystem.setBgmDucking(false);
      portraitMaskGraphics.destroy();
    });

    this.renderBeat();
  }

  update(_time: number, delta: number): void {
    this.voiceWaveTime += delta * 0.012;
    this.voiceWaveGraphics.clear();

    if (audioSystem.isMuted() || !audioSystem.isVoicePlaying()) {
      return;
    }

    const baseX = Math.round(this.speakerText.x + this.speakerText.width + 8);
    const baseY = 177;
    const barColor = PALETTE.goldAccent;

    for (let i = 0; i < 3; i++) {
      const wave = Math.abs(Math.sin(this.voiceWaveTime + i * 1.15));
      const height = 2 + Math.round(wave * 6);
      const bx = baseX + i * 4;
      this.voiceWaveGraphics.fillStyle(PALETTE.woodOutline, 1);
      this.voiceWaveGraphics.fillRect(bx - 1, baseY - height - 1, 4, height + 2);
      this.voiceWaveGraphics.fillStyle(barColor, 1);
      this.voiceWaveGraphics.fillRect(bx, baseY - height, 2, height);
    }
  }

  private renderBeat(): void {
    const beat = this.beats[this.beatIndex];
    if (!beat) {
      this.launchGame();
      return;
    }

    this.speakerText.setText(beat.speaker);
    this.speakerText.setColor(beat.accentColor);

    this.updatePortrait(beat);
    this.renderShowcase(beat);
    this.renderPageIndicator();

    const isLastBeat = this.beatIndex >= this.beats.length - 1;
    this.nextButton.container.setVisible(!isLastBeat);
    this.nextButton.setEnabled(!isLastBeat);
    this.makanButton.container.setVisible(isLastBeat);
    this.makanButton.setEnabled(isLastBeat);

    this.startTypewriter(beat.text);
    audioSystem.playStoryVoice(beat.voiceKey);
  }

  private updatePortrait(beat: StoryBeat): void {
    this.tweens.killTweensOf(this.portraitSprite);
    this.portraitSprite.clearTint();
    this.portraitSprite.setPosition(PORTRAIT_CENTER_X, PORTRAIT_CENTER_Y);

    if (beat.portrait === 'chef-angry') {
      this.portraitSprite.setTexture('chef', 3);
      this.portraitSprite.setTint(0xffa899);
      this.tweens.add({
        targets: this.portraitSprite,
        x: PORTRAIT_CENTER_X + 2,
        y: PORTRAIT_CENTER_Y - 1,
        duration: 55,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      return;
    }

    if (beat.portrait === 'hero') {
      this.portraitSprite.setTexture(this.selectedChar, 0);
    } else {
      this.portraitSprite.setTexture('chef', 0);
    }

    this.tweens.add({
      targets: this.portraitSprite,
      y: PORTRAIT_CENTER_Y - 2,
      duration: 540,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private renderShowcase(beat: StoryBeat): void {
    this.showcaseContainer.removeAll(true);

    const keys = beat.showcaseKeys;
    const count = keys.length;
    if (count === 0) return;

    const spacing = count >= 4 ? 58 : 66;
    const startX = Math.round(NATIVE_WIDTH / 2 - ((count - 1) * spacing) / 2);
    const baseY = 98;

    keys.forEach((key, index) => {
      const sx = Math.round(startX + index * spacing);

      const halo = this.add.graphics();
      halo.fillStyle(PALETTE.woodOutline, 0.42);
      halo.fillCircle(sx, baseY + 1, 20);
      halo.fillStyle(PALETTE.goldAccent, 0.22);
      halo.fillCircle(sx, baseY, 17);
      halo.fillStyle(0xfff5d6, 0.16);
      halo.fillCircle(sx, baseY, 12);
      this.showcaseContainer.add(halo);

      const item =
        key === 'oyen'
          ? this.add.sprite(sx, baseY, 'oyen', 0)
          : this.add.image(sx, baseY, key);
      item.setAlpha(0);
      this.showcaseContainer.add(item);

      this.tweens.add({
        targets: item,
        alpha: 1,
        duration: 160,
        delay: index * 45,
        ease: 'Quad.easeOut',
      });

      this.tweens.add({
        targets: item,
        y: baseY - 4,
        duration: 740 + index * 90,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });
  }

  private renderPageIndicator(): void {
    const total = this.beats.length;
    this.pageText.setText(`${this.beatIndex + 1} / ${total}`);

    this.pageDotsGraphics.clear();
    const startX = 160;
    const cy = 238;
    for (let i = 0; i < total; i++) {
      const dx = startX + i * 11;
      const active = i === this.beatIndex;
      this.pageDotsGraphics.fillStyle(PALETTE.woodOutline, 1);
      this.pageDotsGraphics.fillRect(dx - 3, cy - 3, 6, 6);
      this.pageDotsGraphics.fillStyle(active ? PALETTE.goldAccent : PALETTE.parchmentShade, 1);
      this.pageDotsGraphics.fillRect(dx - 2, cy - 2, 4, 4);
    }
  }

  private startTypewriter(text: string): void {
    this.stopTypewriter();
    this.fullText = text;
    this.typedCount = 0;
    this.isTyping = true;
    this.bodyText.setText('');

    if (text.length === 0) {
      this.isTyping = false;
      return;
    }

    this.typewriterTimer = this.time.addEvent({
      delay: TYPEWRITER_DELAY_MS,
      loop: true,
      callback: () => {
        this.typedCount += 1;
        this.bodyText.setText(this.fullText.slice(0, this.typedCount));
        if (this.typedCount >= this.fullText.length) {
          this.stopTypewriter();
          this.isTyping = false;
        }
      },
    });
  }

  private finishTypewriter(): void {
    this.stopTypewriter();
    this.isTyping = false;
    this.typedCount = this.fullText.length;
    this.bodyText.setText(this.fullText);
  }

  private stopTypewriter(): void {
    if (this.typewriterTimer) {
      this.typewriterTimer.remove(false);
      this.typewriterTimer = undefined;
    }
  }

  private advanceOrFinish(): void {
    if (this.transitioning) return;
    audioSystem.unlock();

    if (this.isTyping) {
      this.finishTypewriter();
      audioSystem.playButton();
      return;
    }

    if (this.beatIndex < this.beats.length - 1) {
      this.beatIndex += 1;
      audioSystem.playButton();
      this.renderBeat();
      return;
    }

    this.launchGame();
  }

  private skipToGame(): void {
    if (this.transitioning) return;
    audioSystem.unlock();
    this.launchGame();
  }

  private launchGame(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.stopTypewriter();
    audioSystem.stopVoice();
    audioSystem.setBgmDucking(false);
    storageSystem.markStorySeen(this.mode);
    audioSystem.playVoiceOrder();
    this.scene.start('GameScene', { mode: this.mode });
  }
}
