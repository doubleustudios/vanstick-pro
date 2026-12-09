import { colourMultiplier, type UnitColour } from './colour';
import type { FighterStats, Side } from './rules';

export interface Fighter {
  id: number;
  side: Side;
  /** What it is: 'stick-fighter' or a creature's species id. */
  unit: string;
  /** Its colour for the colour rule; stick fighters are neutral. */
  colour: UnitColour;
  /** A shiny creature looks different and sparkles; it fights exactly the same. */
  shiny: boolean;
  x: number;
  hp: number;
  maxHp: number;
  attack: number;
  range: number;
  speed: number;
  attackCooldownMs: number;
  /** Time until this fighter can hit again. */
  cooldownLeftMs: number;
}

export function createFighter(
  id: number,
  side: Side,
  x: number,
  stats: FighterStats,
  kind: { unit?: string; colour?: UnitColour; shiny?: boolean } = {},
): Fighter {
  return {
    id,
    side,
    unit: kind.unit ?? 'stick-fighter',
    colour: kind.colour ?? 'neutral',
    shiny: kind.shiny ?? false,
    x,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    attack: stats.attack,
    range: stats.range,
    speed: stats.speed,
    attackCooldownMs: stats.attackCooldownMs,
    cooldownLeftMs: 0,
  };
}

/** Health after a hit. Never below zero. */
export function applyDamage(hp: number, damage: number): number {
  return Math.max(0, hp - Math.max(0, damage));
}

/** What one hit does to this defender: attack times the colour rule, a whole number, at least 1. */
export function hitDamage(attacker: Pick<Fighter, 'attack' | 'colour'>, defender: Pick<Fighter, 'colour'>): number {
  return Math.max(1, Math.round(attacker.attack * colourMultiplier(attacker.colour, defender.colour)));
}

export function isDefeated(hp: number): boolean {
  return hp <= 0;
}

/** Blue marches right (+1), Red marches left (-1). */
export function direction(side: Side): 1 | -1 {
  return side === 'blue' ? 1 : -1;
}

/**
 * The nearest living enemy in front of (or level with) the fighter and within its range,
 * or undefined when none is close enough. Fighters only fight what they meet.
 */
export function findTarget(fighter: Fighter, others: readonly Fighter[]): Fighter | undefined {
  const dir = direction(fighter.side);
  let best: Fighter | undefined;
  let bestDist = Infinity;
  for (const other of others) {
    if (other.side === fighter.side || isDefeated(other.hp)) continue;
    const ahead = (other.x - fighter.x) * dir;
    if (ahead < -fighter.range / 2) continue; // already well behind us
    const dist = Math.abs(other.x - fighter.x);
    if (dist <= fighter.range && dist < bestDist) {
      best = other;
      bestDist = dist;
    }
  }
  return best;
}

/** True when the fighter is close enough to the enemy base to hit it. */
export function reachesBase(fighter: Fighter, enemyBaseX: number, baseHalfWidth: number): boolean {
  return Math.abs(enemyBaseX - fighter.x) <= fighter.range + baseHalfWidth;
}

export interface BaseHealth {
  blue: number;
  red: number;
}

export interface CombatResult {
  fighters: Fighter[];
  bases: BaseHealth;
  /** Ids of fighters removed because their health reached zero. */
  removed: number[];
}

export interface CombatField {
  blueBaseX: number;
  redBaseX: number;
  baseHalfWidth: number;
}

/**
 * Advance every fighter by dtMs.
 * A fighter with an enemy inside its range stops and hits it (a shooter's range is long, so it
 * hits before the enemy reaches it); one that reaches the enemy base hits the base; otherwise it
 * marches on. A hit on another unit is changed by the colour rule; a hit on a base is not. Hits all land at once, then fighters at zero health are removed.
 */
export function stepCombat(
  fighters: readonly Fighter[],
  bases: BaseHealth,
  dtMs: number,
  field: CombatField,
): CombatResult {
  const damage = new Map<number, number>();
  const baseDamage: BaseHealth = { blue: 0, red: 0 };

  const moved = fighters.map((f) => {
    const next = { ...f, cooldownLeftMs: Math.max(0, f.cooldownLeftMs - dtMs) };
    const target = findTarget(f, fighters);
    const enemySide: Side = f.side === 'blue' ? 'red' : 'blue';
    const enemyBaseX = enemySide === 'red' ? field.redBaseX : field.blueBaseX;

    if (target) {
      if (next.cooldownLeftMs === 0) {
        damage.set(target.id, (damage.get(target.id) ?? 0) + hitDamage(f, target));
        next.cooldownLeftMs = f.attackCooldownMs;
      }
    } else if (reachesBase(f, enemyBaseX, field.baseHalfWidth)) {
      if (next.cooldownLeftMs === 0) {
        baseDamage[enemySide] += f.attack;
        next.cooldownLeftMs = f.attackCooldownMs;
      }
    } else {
      next.x = f.x + (direction(f.side) * f.speed * dtMs) / 1000;
    }
    return next;
  });

  const removed: number[] = [];
  const survivors: Fighter[] = [];
  for (const f of moved) {
    const hp = applyDamage(f.hp, damage.get(f.id) ?? 0);
    if (isDefeated(hp)) removed.push(f.id);
    else survivors.push({ ...f, hp });
  }

  return {
    fighters: survivors,
    bases: {
      blue: applyDamage(bases.blue, baseDamage.blue),
      red: applyDamage(bases.red, baseDamage.red),
    },
    removed,
  };
}
