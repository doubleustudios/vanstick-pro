import Phaser from 'phaser';
import { BLUE, RED, drawBase } from '../draw';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../logic/rules';
import { session } from '../session';
import { bigButton, speakerButton, textStyle } from '../ui';
import { creatureTexture, rosterOf } from './BootScene';

function backdrop(scene: Phaser.Scene, top: number, bottom: number): void {
  scene.add.graphics().fillGradientStyle(top, top, bottom, bottom, 1).fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
}

export interface EndData {
  /** The level that was just played. */
  level?: number;
  /** Species id of the creature this win unlocked, if it unlocked one. */
  unlocked?: string;
}

export class WinScene extends Phaser.Scene {
  private unlocked?: string;
  private level = 0;

  constructor() {
    super('Win');
  }

  init(data: EndData): void {
    this.unlocked = data.unlocked;
    this.level = data.level ?? 0;
  }

  create(): void {
    backdrop(this, 0x3a7be8, 0x9fd0ff);
    this.add.text(WORLD_WIDTH / 2, 110, 'You win!', textStyle(110, '#ffe27a')).setOrigin(0.5);

    const roster = rosterOf(this);
    const prize = roster.find((u) => u.id === this.unlocked);
    // Right after the boss, the quiz is next: three right answers win the hero.
    const quizNext = session.quizAfterWin(this.level, roster);
    const hero = roster.find((u) => u.role === 'hero');
    let message = 'You knocked down the Red base!';
    if (prize) {
      message = `You unlocked ${prize.name}!`;
      if (this.textures.exists(creatureTexture(prize.id))) {
        const art = this.add.image(WORLD_WIDTH / 2, 320, creatureTexture(prize.id)).setDisplaySize(230, 230);
        this.tweens.add({ targets: art, y: 300, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    } else if (quizNext && hero) {
      message = `You beat ${hero.name}!\nNow answer 3 questions!`;
      if (this.textures.exists(creatureTexture(hero.id))) {
        this.add.image(WORLD_WIDTH / 2, 320, creatureTexture(hero.id)).setDisplaySize(230, 230);
      }
    } else {
      drawBase(this.add.graphics(), WORLD_WIDTH / 2, 420, BLUE, 1);
    }
    const text = this.add.text(WORLD_WIDTH / 2, 480, message, { ...textStyle(40), align: 'center' }).setOrigin(0.5);
    const speakX = Math.min(WORLD_WIDTH - 60, WORLD_WIDTH / 2 + text.width / 2 + 60);
    speakerButton(this, speakX, 480, () => `You win! ${message}`);
    bigButton(this, WORLD_WIDTH / 2, 610, 380, 120, 'Next', 0x3b9a4f, () => this.scene.start(quizNext ? 'Quiz' : 'Map'));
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
  private level = 1;

  constructor() {
    super('TryAgain');
  }

  init(data: EndData): void {
    this.level = data.level ?? 1;
  }

  create(): void {
    backdrop(this, 0x6b5bd6, 0xc3b8ff);
    const g = this.add.graphics();
    drawBase(g, WORLD_WIDTH / 2, 420, RED, -1);
    this.add.text(WORLD_WIDTH / 2, 120, 'Good try!', textStyle(100, '#ffe27a')).setOrigin(0.5);
    const message = 'Red got your base this time.\nMore miners make more gold!';
    this.add.text(WORLD_WIDTH / 2, 480, message, { ...textStyle(36), align: 'center' }).setOrigin(0.5);
    speakerButton(this, WORLD_WIDTH / 2 + 360, 480, () => `Good try! ${message}`);
    bigButton(this, WORLD_WIDTH / 2 - 110, 620, 380, 120, 'Try again', 0x3b9a4f, () =>
      this.scene.start('Battle', { level: this.level }),
    );
    bigButton(this, WORLD_WIDTH / 2 + 220, 620, 220, 120, 'Map', 0x2f6fe0, () => this.scene.start('Map'));
  }
}
