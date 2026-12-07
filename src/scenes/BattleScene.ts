import Phaser from 'phaser';
import { buyUnit, createBattle, stepBattle, type BattleState } from '../logic/battle';
import { canAfford } from '../logic/gold';
import { BASE_MAX_HP, BLUE_BASE_X, MINE_X, RED_BASE_X, UNIT_COST, WORLD_HEIGHT, WORLD_WIDTH, type UnitKind } from '../logic/rules';
import { BLUE, GOLD, INK, RED, drawBase, drawCoin, drawHealthBar, drawMine, drawStick } from '../draw';
import { bigButton, textStyle, type BigButton } from '../ui';

const GROUND_Y = 540;
/** The longest step the rules are advanced by, so a paused tab does not jump the battle. */
const MAX_STEP_MS = 100;

export class BattleScene extends Phaser.Scene {
  private state!: BattleState;
  private units!: Phaser.GameObjects.Graphics;
  private bars!: Phaser.GameObjects.Graphics;
  private goldText!: Phaser.GameObjects.Text;
  private buttons!: Record<UnitKind, BigButton>;
  private lastX = new Map<number, number>();
  private ending = false;

  constructor() {
    super('Battle');
  }

  /** The current rules state, for tests and debugging in the browser. */
  get battle(): BattleState {
    return this.state;
  }

  create(): void {
    this.state = createBattle();
    this.lastX.clear();
    this.ending = false;

    this.drawField();
    this.bars = this.add.graphics();
    this.units = this.add.graphics();

    const coin = this.add.graphics();
    drawCoin(coin, 60, 50, 24);
    this.goldText = this.add.text(96, 50, '', textStyle(44, '#ffe27a')).setOrigin(0, 0.5);

    this.buttons = {
      miner: bigButton(this, 220, 640, 300, 120, `Miner  ${UNIT_COST.miner}`, 0x3b9a4f, () => this.buy('miner'), (g) =>
        this.drawMinerIcon(g, -105, 40),
      ),
      'stick-fighter': bigButton(
        this,
        560,
        640,
        320,
        120,
        `Fighter  ${UNIT_COST['stick-fighter']}`,
        BLUE,
        () => this.buy('stick-fighter'),
        (g) => this.drawFighterIcon(g, -115, 40),
      ),
    };

    this.add
      .text(WORLD_WIDTH - 40, 640, 'Knock down\nthe Red base!', { ...textStyle(30), align: 'right' })
      .setOrigin(1, 0.5);

    this.refreshHud();
  }

  update(_time: number, delta: number): void {
    if (this.ending) return;
    const before = this.state;
    this.state = stepBattle(this.state, Math.min(delta, MAX_STEP_MS));

    if (this.state.gold > before.gold) this.floatText(`+${this.state.gold - before.gold}`, BLUE_BASE_X, GROUND_Y - 190);
    this.showRemoved(before);
    this.render();
    this.refreshHud();

    if (this.state.outcome !== 'playing') {
      this.ending = true;
      const next = this.state.outcome === 'won' ? 'Win' : 'TryAgain';
      this.time.delayedCall(900, () => this.scene.start(next));
    }
  }

  private buy(kind: UnitKind): void {
    this.state = buyUnit(this.state, kind);
    this.refreshHud();
  }

  private refreshHud(): void {
    this.goldText.setText(String(this.state.gold));
    for (const kind of Object.keys(this.buttons) as UnitKind[]) {
      this.buttons[kind].setEnabled(this.state.outcome === 'playing' && canAfford(this.state.gold, UNIT_COST[kind]));
    }
  }

  private drawField(): void {
    const g = this.add.graphics();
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

  private render(): void {
    const now = this.time.now;
    const g = this.units;
    g.clear();
    const bars = this.bars;
    bars.clear();

    drawHealthBar(bars, BLUE_BASE_X, GROUND_Y - 260, 130, 16, this.state.bases.blue / BASE_MAX_HP, BLUE);
    drawHealthBar(bars, RED_BASE_X, GROUND_Y - 260, 130, 16, this.state.bases.red / BASE_MAX_HP, RED);

    const seen = new Map<number, number>();

    for (const m of this.state.miners) {
      const moving = this.lastX.get(m.id) !== m.x;
      seen.set(m.id, m.x);
      const facing = m.state === 'to-base' ? -1 : 1;
      const digging = m.state === 'mining';
      const y = GROUND_Y + 14 + (m.id % 3) * 6;
      const swing = digging ? (Math.sin(now / 90 + m.id) + 1) / 2 : 0;
      const p = drawStick(g, m.x, y, 0x3b9a4f, { walk: now / 90 + m.id, moving, swing, facing });
      // hard hat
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
      const color = f.side === 'blue' ? BLUE : RED;
      const facing = f.side === 'blue' ? 1 : -1;
      const swing = moving ? 0 : 1 - f.cooldownLeftMs / f.attackCooldownMs;
      const y = GROUND_Y + 4 + (f.id % 4) * 8;
      const p = drawStick(g, f.x, y, color, { walk: now / 80 + f.id, moving, swing, facing });
      // a club
      g.lineStyle(6, 0x8a5a2b, 1).lineBetween(p.handX, p.handY, p.handX + facing * 16, p.handY - 18);
      drawHealthBar(bars, f.x, p.headY - 26, 40, 6, f.hp / f.maxHp, color);
    }

    this.lastX = seen;
  }

  /** A puff where a defeated fighter was. */
  private showRemoved(before: BattleState): void {
    const alive = new Set(this.state.fighters.map((f) => f.id));
    for (const f of before.fighters) {
      if (alive.has(f.id)) continue;
      const puff = this.add.circle(f.x, GROUND_Y - 30, 26, 0xffffff, 0.9);
      this.tweens.add({ targets: puff, scale: 2, alpha: 0, duration: 450, onComplete: () => puff.destroy() });
    }
  }

  private floatText(text: string, x: number, y: number): void {
    const t = this.add.text(x, y, text, textStyle(36, '#ffe27a')).setOrigin(0.5);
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
