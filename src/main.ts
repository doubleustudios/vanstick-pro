import Phaser from 'phaser';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { TryAgainScene, WinScene } from './scenes/EndScenes';
import { WORLD_HEIGHT, WORLD_WIDTH } from './logic/rules';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: WORLD_WIDTH,
  height: WORLD_HEIGHT,
  backgroundColor: '#1d2b3a',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    activePointers: 3,
  },
  scene: [BootScene, BattleScene, WinScene, TryAgainScene],
});

// Handy for checking the game from the browser console.
(window as unknown as { vanstick: Phaser.Game }).vanstick = game;
