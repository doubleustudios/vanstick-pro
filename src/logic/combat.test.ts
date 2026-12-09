import { describe, expect, it } from 'vitest';
import {
  applyDamage,
  createFighter,
  hitDamage,
  findTarget,
  isDefeated,
  reachesBase,
  stepCombat,
  type Fighter,
} from './combat';
import type { FighterStats } from './rules';

const stats: FighterStats = { maxHp: 30, attack: 10, range: 40, speed: 100, attackCooldownMs: 500 };
const field = { blueBaseX: 0, redBaseX: 1000, baseHalfWidth: 50 };
const fullBases = { blue: 100, red: 100 };

function blue(id: number, x: number, over: Partial<Fighter> = {}) {
  return { ...createFighter(id, 'blue', x, stats), ...over };
}
function red(id: number, x: number, over: Partial<Fighter> = {}) {
  return { ...createFighter(id, 'red', x, stats), ...over };
}

describe('damage', () => {
  it('lowers health and never goes below zero', () => {
    expect(applyDamage(30, 10)).toBe(20);
    expect(applyDamage(5, 10)).toBe(0);
    expect(applyDamage(30, -10)).toBe(30);
  });

  it('defeats a unit at zero health', () => {
    expect(isDefeated(0)).toBe(true);
    expect(isDefeated(1)).toBe(false);
  });
});

describe('finding a target', () => {
  it('finds an enemy within range in front', () => {
    expect(findTarget(blue(1, 100), [red(2, 130)])?.id).toBe(2);
  });

  it('ignores enemies out of range', () => {
    expect(findTarget(blue(1, 100), [red(2, 200)])).toBeUndefined();
  });

  it('ignores its own side', () => {
    expect(findTarget(blue(1, 100), [blue(2, 120)])).toBeUndefined();
  });

  it('picks the nearest enemy', () => {
    expect(findTarget(red(1, 500), [blue(2, 470), blue(3, 490)])?.id).toBe(3);
  });

  it('knows when a base is within reach', () => {
    expect(reachesBase(blue(1, 910), 1000, 50)).toBe(true);
    expect(reachesBase(blue(1, 900), 1000, 50)).toBe(false);
  });
});

describe('a combat step', () => {
  it('marches fighters toward the enemy base when nothing is in the way', () => {
    const r = stepCombat([blue(1, 100), red(2, 900)], fullBases, 1000, field);
    expect(r.fighters.find((f) => f.id === 1)?.x).toBeCloseTo(200);
    expect(r.fighters.find((f) => f.id === 2)?.x).toBeCloseTo(800);
  });

  it('stops fighters that meet and has them hit each other', () => {
    const r = stepCombat([blue(1, 480), red(2, 510)], fullBases, 16, field);
    const b = r.fighters.find((f) => f.id === 1)!;
    const rd = r.fighters.find((f) => f.id === 2)!;
    expect(b.x).toBe(480);
    expect(rd.x).toBe(510);
    expect(b.hp).toBe(20);
    expect(rd.hp).toBe(20);
  });

  it('waits for the cooldown before hitting again', () => {
    const first = stepCombat([blue(1, 480), red(2, 510)], fullBases, 16, field);
    const second = stepCombat(first.fighters, first.bases, 16, field);
    expect(second.fighters.find((f) => f.id === 2)!.hp).toBe(20);
    const later = stepCombat(second.fighters, second.bases, 500, field);
    expect(later.fighters.find((f) => f.id === 2)!.hp).toBe(10);
  });

  it('removes a unit whose health reaches zero', () => {
    const r = stepCombat([blue(1, 480, { hp: 100 }), red(2, 510, { hp: 10 })], fullBases, 16, field);
    expect(r.removed).toEqual([2]);
    expect(r.fighters.map((f) => f.id)).toEqual([1]);
  });

  it('lets two fighters knock each other out in the same step', () => {
    const r = stepCombat([blue(1, 480, { hp: 10 }), red(2, 510, { hp: 10 })], fullBases, 16, field);
    expect(r.removed.sort()).toEqual([1, 2]);
    expect(r.fighters).toEqual([]);
  });

  it('hits the enemy base when it gets there', () => {
    const r = stepCombat([blue(1, 950)], fullBases, 16, field);
    expect(r.bases).toEqual({ blue: 100, red: 90 });
    expect(r.fighters[0].x).toBe(950);
  });

  it('fights an enemy before the base behind it', () => {
    const r = stepCombat([blue(1, 950), red(2, 960)], fullBases, 16, field);
    expect(r.bases.red).toBe(100);
  });

  it('never takes a base below zero', () => {
    const r = stepCombat([red(1, 40)], { blue: 5, red: 100 }, 16, field);
    expect(r.bases.blue).toBe(0);
  });
});

describe('the colour rule in combat', () => {
  const hp = { hp: 100, maxHp: 100 };

  it('a fire unit deals double to leaf and half to water', () => {
    const r = stepCombat(
      [blue(1, 480, { colour: 'fire', ...hp }), red(2, 510, { colour: 'leaf', ...hp })],
      fullBases,
      16,
      field,
    );
    expect(r.fighters.find((f) => f.id === 2)!.hp).toBe(80); // 10 x 2
    expect(r.fighters.find((f) => f.id === 1)!.hp).toBe(95); // 10 x 0.5

    const w = stepCombat(
      [blue(1, 480, { colour: 'fire', ...hp }), red(2, 510, { colour: 'water', ...hp })],
      fullBases,
      16,
      field,
    );
    expect(w.fighters.find((f) => f.id === 2)!.hp).toBe(95);
    expect(w.fighters.find((f) => f.id === 1)!.hp).toBe(80);
  });

  it('stick units deal and take normal damage against every colour', () => {
    for (const colour of ['fire', 'water', 'leaf'] as const) {
      const r = stepCombat([blue(1, 480, hp), red(2, 510, { colour, ...hp })], fullBases, 16, field);
      expect(r.fighters.find((f) => f.id === 1)!.hp).toBe(90);
      expect(r.fighters.find((f) => f.id === 2)!.hp).toBe(90);
    }
  });

  it('a new fighter is a neutral stick fighter unless told otherwise', () => {
    expect(createFighter(1, 'blue', 0, stats)).toMatchObject({ colour: 'neutral', unit: 'stick-fighter' });
    expect(createFighter(1, 'blue', 0, stats, { colour: 'leaf', unit: 'sproutle' })).toMatchObject({
      colour: 'leaf',
      unit: 'sproutle',
    });
  });

  it('a halved hit still does at least 1 damage', () => {
    const r = stepCombat(
      [blue(1, 480, { colour: 'fire', attack: 1, ...hp }), red(2, 510, { colour: 'water', ...hp })],
      fullBases,
      16,
      field,
    );
    expect(r.fighters.find((f) => f.id === 2)!.hp).toBe(99);
  });

  it('colour makes no difference to a base', () => {
    const r = stepCombat([blue(1, 950, { colour: 'fire' })], fullBases, 16, field);
    expect(r.bases.red).toBe(90);
  });
});

describe('a shooter', () => {
  const shooter = (id: number, x: number) => blue(id, x, { range: 220 });

  it('damages an enemy before reaching it, and stands still while it shoots', () => {
    const r = stepCombat([shooter(1, 300), red(2, 500)], fullBases, 16, field);
    const s = r.fighters.find((f) => f.id === 1)!;
    const enemy = r.fighters.find((f) => f.id === 2)!;
    expect(enemy.hp).toBe(20); // hit from 200 away
    expect(s.x).toBe(300);
    expect(s.hp).toBe(30); // the enemy cannot reach back yet
    expect(enemy.x).toBeLessThan(500); // it keeps walking toward the shooter
    expect(Math.abs(enemy.x - s.x)).toBeGreaterThan(enemy.range);
  });

  it('walks on when nothing is within its range', () => {
    const r = stepCombat([shooter(1, 100), red(2, 900)], fullBases, 1000, field);
    expect(r.fighters.find((f) => f.id === 1)!.x).toBeCloseTo(200);
  });

  it('hits the enemy base from its range', () => {
    const r = stepCombat([shooter(1, 740)], fullBases, 16, field);
    expect(r.bases.red).toBe(90);
    expect(r.fighters[0].x).toBe(740);
  });
});

describe('a hit is always a whole number', () => {
  it('rounds a halved odd attack, so health never has halves', () => {
    expect(hitDamage({ attack: 7, colour: 'fire' }, { colour: 'water' })).toBe(4); // 3.5
    expect(hitDamage({ attack: 15, colour: 'water' }, { colour: 'leaf' })).toBe(8); // 7.5
    expect(hitDamage({ attack: 29, colour: 'fire' }, { colour: 'rock' })).toBe(15); // 14.5
    expect(hitDamage({ attack: 11, colour: 'leaf' }, { colour: 'water' })).toBe(22);
    expect(hitDamage({ attack: 1, colour: 'fire' }, { colour: 'water' })).toBe(1); // never less than 1
  });

  it('a resisted creature hit leaves whole health in a battle step', () => {
    const attacker = blue(1, 480, { attack: 7, colour: 'fire', unit: 'bubbloo' });
    const target = red(2, 500, { colour: 'water', unit: 'puddlefin' });
    const after = stepCombat([attacker, target], fullBases, 16, field);
    const hit = after.fighters.find((f) => f.id === 2)!;
    expect(hit.hp).toBe(30 - 4);
    expect(Number.isInteger(hit.hp)).toBe(true);
  });
});
