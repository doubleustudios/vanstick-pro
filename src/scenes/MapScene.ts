import Phaser from 'phaser';
import { LEVELS, isLevelOpen, unlockFor, type LevelDef } from '../logic/levels';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../logic/rules';
import { session } from '../session';
import { goTo, speakerButton, textStyle } from '../ui';
import { creatureTexture, rosterOf } from './BootScene';

interface Tile {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where each level's tile goes: the ten campaign levels in two rows of five on the left, the boss
 * in one tall tile on the right, and the six bonus levels in a row along the bottom.
 */
function tilePlace(level: LevelDef, bonusIndex: number): Tile {
  if (level.kind === 'boss') return { x: 1130, y: 310, width: 230, height: 340 };
  if (level.kind === 'bonus') return { x: 125 + bonusIndex * 195, y: 590, width: 175, height: 160 };
  const i = level.number - 1;
  return { x: 125 + (i % 5) * 195, y: 220 + Math.floor(i / 5) * 180, width: 175, height: 160 };
}

/** The level map: one tile per level. A new game has only level 1 open. */
export class MapScene extends Phaser.Scene {
  /** True once a level has been picked, until the map is shown again. */
  private going = false;

  constructor() {
    super('Map');
  }

  create(): void {
    this.going = false;
    this.add.graphics().fillGradientStyle(0x7ec8f2, 0x7ec8f2, 0xcdeefc, 0xcdeefc, 1).fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.add.graphics().fillStyle(0x5fae4e, 1).fillRect(0, WORLD_HEIGHT - 40, WORLD_WIDTH, 40);

    const title = 'Pick a level!';
    const hint = 'Win to get a new creature.';
    this.add.text(WORLD_WIDTH / 2, 50, title, textStyle(60, '#ffe27a')).setOrigin(0.5);
    this.add.text(WORLD_WIDTH / 2, 108, hint, textStyle(28)).setOrigin(0.5);
    speakerButton(this, WORLD_WIDTH / 2 + 270, 56, () => `${title} ${hint}`);

    // A tile for every level. The bonus levels stay locked until the boss is beaten.
    let bonusIndex = 0;
    for (const level of LEVELS) this.addTile(level, level.kind === 'bonus' ? bonusIndex++ : 0);
  }

  private addTile(level: LevelDef, bonusIndex: number): void {
    const { x, y, width: TILE_W, height: TILE_H } = tilePlace(level, bonusIndex);
    const roster = rosterOf(this);
    const won = session.save.levels_won.includes(level.number);
    const open = isLevelOpen(session.save, level.number);
    const prize = unlockFor(level.number, roster);
    // The boss is beaten but its quiz is not passed yet: the tile opens the quiz.
    const quiz = level.kind === 'boss' && won && session.quizPending(roster);
    const got = won && !quiz;
    const color = level.kind === 'boss' ? (got ? 0x3b9a4f : open ? 0x8e44ad : 0x8a93a0) : won ? 0x3b9a4f : open ? 0x2f6fe0 : 0x8a93a0;

    const bg = this.add.graphics();
    bg.fillStyle(0x1d2b3a, 0.35).fillRoundedRect(-TILE_W / 2 + 4, -TILE_H / 2 + 6, TILE_W, TILE_H, 26);
    bg.fillStyle(color, 1).fillRoundedRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H, 26);
    bg.lineStyle(5, 0xffffff, 0.9).strokeRoundedRect(-TILE_W / 2, -TILE_H / 2, TILE_W, TILE_H, 26);
    const children: Phaser.GameObjects.GameObject[] = [bg];

    children.push(this.add.text(-TILE_W / 2 + 18, -TILE_H / 2 + 8, String(level.number), textStyle(56)).setOrigin(0, 0));

    // The creature this level gives: in full colour once won, a shadow until then.
    if (prize && this.textures.exists(creatureTexture(prize.id))) {
      const size = level.kind === 'boss' ? 190 : 100;
      const art = this.add.image(level.kind === 'boss' ? 0 : 30, level.kind === 'boss' ? 40 : 22, creatureTexture(prize.id));
      art.setDisplaySize(size, size);
      if (!got) art.setTintFill(0x1d2b3a).setAlpha(open ? 0.55 : 0.3);
      children.push(art);
    }
    const badge = got ? '⭐' : quiz ? '➕' : open ? '' : '🔒';
    if (badge) children.push(this.add.text(TILE_W / 2 - 14, -TILE_H / 2 + 10, badge, { fontSize: '40px' }).setOrigin(1, 0));

    const tile = this.add.container(x, y, children);
    tile.setSize(TILE_W, TILE_H);
    tile.setInteractive({ useHandCursor: open });
    tile.setData('level', level.number);
    tile.on('pointerdown', () => {
      // The first tap on an open tile is the one that counts: more taps change nothing.
      if (this.going) return;
      // Start each shake and press from where the tile belongs, so fast taps never leave it moved.
      this.tweens.killTweensOf(tile);
      tile.setPosition(x, y).setScale(1);
      if (!open) {
        this.tweens.add({ targets: tile, x: x + 10, duration: 50, yoyo: true, repeat: 2 });
        return;
      }
      this.going = true;
      this.tweens.add({
        targets: tile,
        scale: 0.92,
        duration: 70,
        yoyo: true,
        onComplete: () => (quiz ? goTo(this, 'Quiz') : goTo(this, 'Battle', { level: level.number })),
      });
    });
    // The next level to play gently bounces so it is easy to find.
    if (open && !got) this.tweens.add({ targets: tile, scale: 1.06, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
}
