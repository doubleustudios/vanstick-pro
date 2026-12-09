import Phaser from 'phaser';
import { BLUE, RED, drawBase } from '../draw';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../logic/rules';
import { bigButton, speakerButton, textStyle } from '../ui';

function backdrop(scene: Phaser.Scene, top: number, bottom: number): void {
  scene.add.graphics().fillGradientStyle(top, top, bottom, bottom, 1).fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
}

export class WinScene extends Phaser.Scene {
  constructor() {
    super('Win');
  }

  create(): void {
    backdrop(this, 0x3a7be8, 0x9fd0ff);
    const g = this.add.graphics();
    drawBase(g, WORLD_WIDTH / 2, 420, BLUE, 1);
    this.add.text(WORLD_WIDTH / 2, 120, 'You win!', textStyle(110, '#ffe27a')).setOrigin(0.5);
    const message = 'You knocked down the Red base!';
    this.add.text(WORLD_WIDTH / 2, 480, message, textStyle(40)).setOrigin(0.5);
    speakerButton(this, WORLD_WIDTH / 2 + 400, 480, () => `You win! ${message}`);
    bigButton(this, WORLD_WIDTH / 2, 600, 380, 120, 'Play again', 0x3b9a4f, () => this.scene.start('Battle'));
    this.cheer();
  }

  private cheer(): void {
    const colors = [0xffe27a, 0xffffff, 0x7ee08a, 0xff9ad5];
    for (let i = 0; i < 40; i++) {
      const piece = this.add.rectangle(
        Phaser.Math.Between(0, WORLD_WIDTH),
        Phaser.Math.Between(-300, -20),
        12,
        18,
        colors[i % colors.length],
      );
      this.tweens.add({
        targets: piece,
        y: WORLD_HEIGHT + 40,
        angle: Phaser.Math.Between(180, 720),
        duration: Phaser.Math.Between(2200, 4000),
        delay: Phaser.Math.Between(0, 1500),
        repeat: -1,
      });
    }
  }
}

export class TryAgainScene extends Phaser.Scene {
  constructor() {
    super('TryAgain');
  }

  create(): void {
    backdrop(this, 0x6b5bd6, 0xc3b8ff);
    const g = this.add.graphics();
    drawBase(g, WORLD_WIDTH / 2, 420, RED, -1);
    this.add.text(WORLD_WIDTH / 2, 120, 'Good try!', textStyle(100, '#ffe27a')).setOrigin(0.5);
    const message = 'Red got your base this time.\nMore miners make more gold!';
    this.add.text(WORLD_WIDTH / 2, 480, message, { ...textStyle(36), align: 'center' }).setOrigin(0.5);
    speakerButton(this, WORLD_WIDTH / 2 + 360, 480, () => `Good try! ${message}`);
    bigButton(this, WORLD_WIDTH / 2, 620, 380, 120, 'Try again', 0x3b9a4f, () => this.scene.start('Battle'));
  }
}
