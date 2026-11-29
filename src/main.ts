import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { MenuBookScene } from './scenes/MenuBookScene';
import { StoryIntroScene } from './scenes/StoryIntroScene';
import { TitleScene } from './scenes/TitleScene';
import { NATIVE_HEIGHT, NATIVE_WIDTH, setDebugState } from './types/game';
import { initMobilePortraitDeck } from './ui/MobilePortraitDeck';

setDebugState({
  scene: 'BootScene',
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
});

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: NATIVE_WIDTH,
  height: NATIVE_HEIGHT,
  backgroundColor: '#1A100A',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.NO_CENTER,
    width: NATIVE_WIDTH,
    height: NATIVE_HEIGHT,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [BootScene, TitleScene, StoryIntroScene, MenuBookScene, GameScene, GameOverScene],
};

const game = new Phaser.Game(config);
initMobilePortraitDeck();

if (typeof window !== 'undefined') {
  const refreshScale = (): void => {
    game.scale.refresh();
  };
  window.addEventListener('resize', refreshScale);
  window.addEventListener('orientationchange', refreshScale);
}
