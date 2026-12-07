import { describe, expect, it } from 'vitest';
import {
  applyDamage,
  createFighter,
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
