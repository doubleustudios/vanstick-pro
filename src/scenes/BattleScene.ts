import Phaser from 'phaser';
import { buyUnit, createBattle, stepBattle, unitCost, type BattleState } from '../logic/battle';
import { colourMultiplier, type Colour } from '../logic/colour';
import { findTarget, type Fighter } from '../logic/combat';
import { canAfford } from '../logic/gold';
import { layoutButtons } from '../logic/layout';
import { LEVELS, buyableUnits, isLevelOpen, levelByNumber, unlockFor, type LevelDef } from '../logic/levels';
import type { UnitDef } from '../logic/roster';
import { BASE_HALF_WIDTH, BLUE_BASE_X, MINE_X, RED_BASE_X, WORLD_HEIGHT, WORLD_WIDTH, type Role } from '../logic/rules';
import { BLUE, GOLD, INK, RED, drawBase, drawCoin, drawHealthBar, drawMine, drawStick } from '../draw';
import { session } from '../session';
import { bigButton, type BigButton, COLOUR_PAINT, goTo, speakerButton, textStyle, unitButton } from '../ui';
import { MINER_SPECIES, creatureTexture, rosterOf, shiniesOf, shinyTexture } from './BootScene';

const GROUND_Y = 540;
/** The longest step the rules are advanced by, so a paused tab does not jump the battle. */
const MAX_STEP_MS = 100;
/** Where the unit buttons go: the strip under the battlefield. */
const BUTTON_AREA = { x: 16, y: 584, width: 1248, height: 128 };

/** Where a creature is drawn: units that stop at the same spot are a little apart, so each can be seen. */
function drawnX(f: Pick<Fighter, 'id' | 'x'>): number {
  return f.x + ((f.id * 37) % 25) - 12;
}

/** How tall each kind of creature is drawn. */
const ROLE_SIZE: Record<Role, number> = { tank: 88, attacker: 70, shooter: 64, hero: 124 };
const MINER_SIZE = 66;
const MINER_BROWN = 0x8b6b4a;

const DEPTH = { ground: 0, marks: 2, sprites: 3, bars: 4, effects: 5, hud: 10 };

export class BattleScene extends Phaser.Scene {
  private state!: BattleState;
  /** Team rings and stick people, redrawn every frame. */
  private marks!: Phaser.GameObjects.Graphics;
  private bars!: Phaser.GameObjects.Graphics;
  private goldText!: Phaser.GameObjects.Text;
  private buttons = new Map<string, BigButton>();
  private units = new Map<string, UnitDef>();
  /** One picture per creature (or Rock Man miner) on the field, by unit id. */
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private lastX = new Map<number, number>();
  private lastCooldown = new Map<number, number>();
  private ending = false;
  /** The fighters as they stood before the last step: what each hit in that step was aimed at. */
  private hitFrom: readonly Fighter[] = [];
  private level: LevelDef = LEVELS[0];

  constructor() {
    super('Battle');
  }

  /** Started with { level } from the map. A level that is not open yet falls back to level 1. */
  init(data: { level?: number }): void {
    const wanted = levelByNumber(data.level ?? 1);
    this.level = wanted && isLevelOpen(session.save, wanted.number) ? wanted : LEVELS[0];
  }

  /** The current rules state, for tests and debugging in the browser. */
  get battle(): BattleState {
    return this.state;
  }

  create(): void {
    const roster = rosterOf(this);
    this.units = new Map(roster.map((u) => [u.id, u]));
    this.state = createBattle({
      roster,
      level: this.level,
      buyable: buyableUnits(session.save, roster),
      seed: Date.now(),
      // Only creatures whose shiny art really loaded can come out shiny.
      shinies: shiniesOf(this).filter((id) => this.textures.exists(shinyTexture(id))),
    });
    this.sprites.clear();
    this.buttons.clear();
    this.hitFrom = [];
    this.lastX.clear();
    this.lastCooldown.clear();
    this.ending = false;

    this.drawField();
    this.marks = this.add.graphics().setDepth(DEPTH.marks);
    this.bars = this.add.graphics().setDepth(DEPTH.bars);

    const coin = this.add.graphics().setDepth(DEPTH.hud);
    drawCoin(coin, 60, 50, 24);
    this.goldText = this.add.text(96, 50, '', textStyle(44, '#ffe27a')).setOrigin(0, 0.5).setDepth(DEPTH.hud);

    const message = this.levelMessage();
    const speak = speakerButton(this, WORLD_WIDTH - 56, 50, () => message, 64);
    speak?.setDepth(DEPTH.hud);
    this.add
      .text(speak ? WORLD_WIDTH - 104 : WORLD_WIDTH - 40, 50, message, textStyle(30))
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add.text(300, 50, `Level ${this.level.number}`, textStyle(36)).setOrigin(0, 0.5).setDepth(DEPTH.hud);
    const map = bigButton(this, 540, 50, 160, 76, 'Map', 0x6b7280, () => goTo(this, 'Map'));
    map.container.setDepth(DEPTH.hud);

    this.makeButtons();
    this.refreshHud();
  }

  update(_time: number, delta: number): void {
    if (this.ending) return;
    const before = this.state;
    this.state = stepBattle(this.state, Math.min(delta, MAX_STEP_MS));

    if (this.state.gold > before.gold) this.floatText(`+${this.state.gold - before.gold}`, BLUE_BASE_X, GROUND_Y - 190);
    this.showRemoved(before);
    this.hitFrom = before.fighters;
    this.render();
    this.refreshHud();

    if (this.state.outcome !== 'playing') {
      this.ending = true;
      const level = this.level.number;
      if (this.state.outcome === 'won') {
        // Saved straight away, so closing the game on the win screen keeps the win.
        const unlocked = session.win(level, this.state.roster)?.id;
        this.time.delayedCall(900, () => goTo(this, 'Win', { level, unlocked }));
      } else {
        this.time.delayedCall(900, () => goTo(this, 'TryAgain', { level }));
      }
    }
  }

  /**
   * The line at the top of the battle. When the newest creature beats the colour Red mostly
   * sends (levels 2 to 4 are built that way), it says so: that is how the colour rule is taught.
   */
  private levelMessage(): string {
    const newest = unlockFor(this.level.number - 1, this.state.roster);
    const weights = new Map<Colour, number>();
    for (const entry of this.level.red) {
      const colour = this.units.get(entry.unit)?.colour;
      if (colour) weights.set(colour, (weights.get(colour) ?? 0) + entry.weight);
    }
    const main = [...weights].sort((a, b) => b[1] - a[1])[0];
    const total = [...weights.values()].reduce((sum, n) => sum + n, 0);
    if (newest && main && main[1] > total / 2 && colourMultiplier(newest.colour, main[0]) === 2) {
      const cap = (word: string) => word[0].toUpperCase() + word.slice(1);
      return `${cap(newest.colour)} beats ${main[0]}! Send ${newest.name}!`;
    }
    return 'Knock down the Red base!';
  }

  private buy(kind: string): void {
    this.state = buyUnit(this.state, kind);
    this.refreshHud();
  }

  private makeButtons(): void {
    const kinds = this.state.buyable.filter((kind) => unitCost(this.state, kind) !== undefined);
    const rects = layoutButtons(kinds.length, BUTTON_AREA);
    kinds.forEach((kind, i) => {
      const def = this.units.get(kind);
      const common = { ...rects[i], cost: unitCost(this.state, kind)!, onTap: () => this.buy(kind) };
      let button: BigButton;
      if (kind === 'miner') {
        button = unitButton(this, {
          ...common,
          name: 'Miner',
          color: MINER_BROWN,
          texture: creatureTexture(MINER_SPECIES),
          draw: (g, x, y) => this.drawMinerIcon(g, x, y),
        });
      } else if (def) {
        button = unitButton(this, {
          ...common,
          name: def.name,
          color: COLOUR_PAINT[def.colour],
          texture: creatureTexture(def.id),
          draw: (g, x, y) => g.fillStyle(0xffffff, 0.9).fillCircle(x, y - 34, 26),
        });
      } else {
        button = unitButton(this, { ...common, name: 'Fighter', color: BLUE, draw: (g, x, y) => this.drawFighterIcon(g, x, y) });
      }
      button.container.setDepth(DEPTH.hud);
      this.buttons.set(kind, button);
    });
  }

  private refreshHud(): void {
    this.goldText.setText(String(this.state.gold));
    for (const [kind, button] of this.buttons) {
      const cost = unitCost(this.state, kind);
      button.setEnabled(this.state.outcome === 'playing' && cost !== undefined && canAfford(this.state.gold, cost));
    }
  }

  private drawField(): void {
    const g = this.add.graphics().setDepth(DEPTH.ground);
    g.fillGradientStyle(0x7ec8f2, 0x7ec8f2, 0xcdeefc, 0xcdeefc, 1).fillRect(0, 0, WORLD_WIDTH, GROUND_Y);
    g.fillStyle(0xffffff, 0.85);
    for (const [cx, cy] of [
      [300, 110],
      [760, 80],
      [1050, 150],
    ]) {
      g.fillEllipse(cx, cy, 140, 46).fillEllipse(cx + 40, cy - 16, 90, 50);
    }
    g.fillStyle(0x9fd67a, 1).fillEllipse(640, GROUND_Y + 30, 1600, 220);
    g.fillStyle(0x5fae4e, 1).fillRect(0, GROUND_Y, WORLD_WIDTH, WORLD_HEIGHT - GROUND_Y);
    g.fillStyle(0x4c9a3e, 1).fillRect(0, GROUND_Y, WORLD_WIDTH, 10);
    drawMine(g, MINE_X, GROUND_Y);
    drawBase(g, BLUE_BASE_X, GROUND_Y, BLUE, 1);
    drawBase(g, RED_BASE_X, GROUND_Y, RED, -1);
  }

  /** Show (or move) the picture for one unit. Returns false when its art is not loaded. */
  private placeSprite(id: number, texture: string, x: number, footY: number, size: number, flip: boolean, angle = 0): boolean {
    if (!this.textures.exists(texture)) return false;
    let sprite = this.sprites.get(id);
    if (!sprite) {
      sprite = this.add.image(x, footY, texture).setOrigin(0.5, 1).setDepth(DEPTH.sprites);
      this.sprites.set(id, sprite);
    }
    sprite.setPosition(x, footY).setDisplaySize(size, size).setFlipX(flip).setAngle(angle);
    return true;
  }

  private render(): void {
    const now = this.time.now;
    const g = this.marks;
    g.clear();
    const bars = this.bars;
    bars.clear();

    drawHealthBar(bars, BLUE_BASE_X, GROUND_Y - 260, 130, 16, this.state.bases.blue / this.state.baseMax.blue, BLUE);
    drawHealthBar(bars, RED_BASE_X, GROUND_Y - 260, 130, 16, this.state.bases.red / this.state.baseMax.red, RED);

    const seen = new Map<number, number>();
    const cooldowns = new Map<number, number>();

    for (const m of this.state.miners) {
      const moving = this.lastX.get(m.id) !== m.x;
      seen.set(m.id, m.x);
      const facing = m.state === 'to-base' ? -1 : 1;
      const digging = m.state === 'mining';
      const y = GROUND_Y + 14 + (m.id % 3) * 6;
      const hop = moving ? Math.abs(Math.sin(now / 110 + m.id)) * 5 : 0;
      const wobble = digging ? Math.sin(now / 70 + m.id) * 12 : 0;

      const minerArt = m.shiny ? shinyTexture(MINER_SPECIES) : creatureTexture(MINER_SPECIES);
      if (this.placeSprite(m.id, minerArt, m.x, y - hop, MINER_SIZE, facing === -1, wobble)) {
        g.fillStyle(BLUE, 0.85).fillEllipse(m.x, y - 2, MINER_SIZE * 0.8, 14);
        if (m.shiny) this.sparkle(bars, m.x, y - hop - MINER_SIZE / 2, MINER_SIZE, now + m.id * 300);
        if (digging) this.drawPick(bars, m.x + 24, y - 30 + Math.sin(now / 70 + m.id) * 8, 1);
        if (m.carrying > 0) {
          bars.fillStyle(0xa8743f, 1).fillCircle(m.x, y - hop - MINER_SIZE - 2, 12);
          drawCoin(bars, m.x, y - hop - MINER_SIZE - 8, 7);
        }
        continue;
      }
      // No Rock Man art: a stick miner with a hard hat does the job.
      const swing = digging ? (Math.sin(now / 90 + m.id) + 1) / 2 : 0;
      const p = drawStick(g, m.x, y, 0x3b9a4f, { walk: now / 90 + m.id, moving, swing, facing });
      g.fillStyle(GOLD, 1).fillEllipse(m.x, p.headY - 8, 26, 12);
      this.drawPick(g, p.handX, p.handY, facing);
      if (m.carrying > 0) {
        g.fillStyle(0xa8743f, 1).fillCircle(m.x - facing * 14, p.headY + 22, 11);
        drawCoin(g, m.x - facing * 14, p.headY + 16, 6);
      }
    }

    for (const f of this.state.fighters) {
      const moving = this.lastX.get(f.id) !== f.x;
      seen.set(f.id, f.x);
      cooldowns.set(f.id, f.cooldownLeftMs);
      const justHit = f.cooldownLeftMs > (this.lastCooldown.get(f.id) ?? f.cooldownLeftMs);
      const color = f.side === 'blue' ? BLUE : RED;
      const facing = f.side === 'blue' ? 1 : -1;
      const swing = moving ? 0 : 1 - f.cooldownLeftMs / f.attackCooldownMs;
      const y = GROUND_Y + 4 + (f.id % 4) * 8;
      const def = this.units.get(f.unit);

      if (def) {
        const size = ROLE_SIZE[def.role];
        const shooter = f.range > 100;
        const hop = moving ? Math.abs(Math.sin(now / 100 + f.id)) * 5 : 0;
        // A unit that hits by hand leans into each hit.
        const lunge = !moving && !shooter ? Math.sin(Math.PI * Math.min(1, swing * 3)) * 10 * facing : 0;
        // Units that stop at the same spot are drawn a little apart, so each one can be seen.
        const x = drawnX(f);
        const art = f.shiny ? shinyTexture(def.id) : creatureTexture(def.id);
        if (this.placeSprite(f.id, art, x + lunge, y - hop, size, facing === -1)) {
          g.fillStyle(color, 0.85).fillEllipse(x, y - 2, size * 0.8, 16);
          if (f.shiny) this.sparkle(bars, x + lunge, y - hop - size / 2, size, now + f.id * 300);
        } else {
          // No art for this creature: a ball in its colour, with a team ring.
          g.fillStyle(color, 1).fillCircle(x, y - size / 2, size / 2);
          g.fillStyle(COLOUR_PAINT[def.colour], 1).fillCircle(x, y - size / 2, size / 2 - 6);
        }
        const barY = y - size - 14;
        drawHealthBar(bars, x, barY, 44, 7, f.hp / f.maxHp, color);
        bars.fillStyle(INK, 1).fillCircle(x - 32, barY + 3.5, 7);
        bars.fillStyle(COLOUR_PAINT[def.colour], 1).fillCircle(x - 32, barY + 3.5, 5);
        if (justHit && shooter) this.shoot(f, x + lunge, y - size / 2, COLOUR_PAINT[def.colour]);
        continue;
      }

      const p = drawStick(g, f.x, y, color, { walk: now / 80 + f.id, moving, swing, facing });
      // a club
      g.lineStyle(6, 0x8a5a2b, 1).lineBetween(p.handX, p.handY, p.handX + facing * 16, p.handY - 18);
      drawHealthBar(bars, f.x, p.headY - 26, 40, 6, f.hp / f.maxHp, color);
    }

    for (const [id, sprite] of this.sprites) {
      if (seen.has(id)) continue;
      sprite.destroy();
      this.sprites.delete(id);
    }
    this.lastX = seen;
    this.lastCooldown = cooldowns;
  }

  /** Twinkling stars around a shiny creature. */
  private sparkle(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, time: number): void {
    for (let i = 0; i < 4; i++) {
      const phase = time / 260 + i * 1.7;
      const twinkle = (Math.sin(phase) + 1) / 2; // 0..1
      if (twinkle < 0.15) continue;
      const angle = time / 1400 + (i * Math.PI) / 2;
      const sx = x + Math.cos(angle) * size * 0.55;
      const sy = y + Math.sin(angle) * size * 0.5;
      const r = 3 + twinkle * 7;
      g.fillStyle(0xffffff, 0.95);
      g.fillTriangle(sx - r, sy, sx + r, sy, sx, sy - r * 1.6);
      g.fillTriangle(sx - r, sy, sx + r, sy, sx, sy + r * 1.6);
      g.fillStyle(0xffe27a, 1).fillCircle(sx, sy, r * 0.45);
    }
  }

  /** A little ball flying from a shooter to what it hit. */
  private shoot(f: Fighter, fromX: number, y: number, paint: number): void {
    const facing = f.side === 'blue' ? 1 : -1;
    const enemyBaseX = f.side === 'blue' ? RED_BASE_X : BLUE_BASE_X;
    // The hit was decided on the fighters as they stood before this step, plus any that came out in
    // it, so that is where the shot goes, even when it was the one that defeated its target.
    const came = this.state.fighters.filter((n) => !this.hitFrom.some((p) => p.id === n.id));
    const stood = [...this.hitFrom, ...came];
    const target = findTarget(stood.find((p) => p.id === f.id) ?? f, stood);
    const reach = f.range + BASE_HALF_WIDTH;
    const toX = target ? drawnX(target) : f.x + facing * Math.min(reach, Math.abs(enemyBaseX - f.x));
    const shot = this.add.circle(fromX + facing * 20, y, 8, paint).setStrokeStyle(3, 0xffffff).setDepth(DEPTH.effects);
    this.tweens.add({ targets: shot, x: toX, duration: 180, onComplete: () => shot.destroy() });
  }

  /** A puff where a defeated fighter was. */
  private showRemoved(before: BattleState): void {
    const alive = new Set(this.state.fighters.map((f) => f.id));
    for (const f of before.fighters) {
      if (alive.has(f.id)) continue;
      const puff = this.add.circle(f.x, GROUND_Y - 30, 26, 0xffffff, 0.9).setDepth(DEPTH.effects);
      this.tweens.add({ targets: puff, scale: 2, alpha: 0, duration: 450, onComplete: () => puff.destroy() });
    }
  }

  private floatText(text: string, x: number, y: number): void {
    const t = this.add.text(x, y, text, textStyle(36, '#ffe27a')).setOrigin(0.5).setDepth(DEPTH.effects);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }

  private drawPick(g: Phaser.GameObjects.Graphics, x: number, y: number, facing: 1 | -1): void {
    g.lineStyle(5, 0x8a5a2b, 1).lineBetween(x, y, x + facing * 10, y - 20);
    g.lineStyle(5, 0x9aa3ad, 1).lineBetween(x + facing * 2, y - 24, x + facing * 20, y - 14);
  }

  private drawMinerIcon(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const p = drawStick(g, x, y, INK, { walk: 0, moving: false, swing: 0.3, facing: 1 });
    g.fillStyle(GOLD, 1).fillEllipse(x, p.headY - 8, 26, 12);
    this.drawPick(g, p.handX, p.handY, 1);
  }

  private drawFighterIcon(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const p = drawStick(g, x, y, INK, { walk: 0, moving: false, swing: 0.3, facing: 1 });
    g.lineStyle(6, 0x8a5a2b, 1).lineBetween(p.handX, p.handY, p.handX + 16, p.handY - 18);
  }
}
