/**
 * Numbers that tune the battle. Everything is in world pixels, milliseconds and gold.
 * The battlefield is 1280 x 720; units walk along one line, so only x matters.
 */

export type Side = 'blue' | 'red';
export type UnitKind = 'miner' | 'stick-fighter';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;

export const BLUE_BASE_X = 110;
export const RED_BASE_X = 1170;
/** Blue's gold mine, between Blue's base and the middle of the field. */
export const MINE_X = 360;

export const BASE_MAX_HP = 300;
export const STARTING_GOLD = 150;

export const UNIT_COST: Record<UnitKind, number> = {
  miner: 50,
  'stick-fighter': 60,
};

export const MINER = {
  speed: 110, // px per second
  mineTimeMs: 1000,
  load: 25, // gold carried back each trip
} as const;

export interface FighterStats {
  maxHp: number;
  attack: number;
  /** How close an enemy (or base) must be to be hit: the fighters "meet" at this distance. */
  range: number;
  speed: number; // px per second
  attackCooldownMs: number;
}

export const STICK_FIGHTER: FighterStats = {
  maxHp: 60,
  attack: 10,
  range: 40,
  speed: 70,
  attackCooldownMs: 800,
};

/** How far from a base's centre a fighter stops to hit it. */
export const BASE_HALF_WIDTH = 45;

export const COMPUTER = {
  firstWaveMs: 8000,
  intervalMs: 10000,
} as const;

/** What a creature does on the field. units.json gives each creature one role. */
export type Role = 'tank' | 'attacker' | 'shooter' | 'hero';

export interface RoleRules {
  /** A unit's health is (VanMon hp + defense) times this. */
  hpFactor: number;
  /** A unit's hit is VanMon attack times this. */
  attackFactor: number;
  range: number;
  speed: number; // px per second
  attackCooldownMs: number;
}

/**
 * How a role turns a creature's VanMon stats into a unit.
 * Tank: lots of health, slow. Attacker: fast, hits hard. Shooter: hits from far away, little health.
 * Hero: the most of everything (Super Shadehog).
 * The health factors are far enough apart that any tank out-lasts any attacker, whichever creatures get the roles.
 */
export const ROLES: Record<Role, RoleRules> = {
  tank: { hpFactor: 2, attackFactor: 0.18, range: 40, speed: 45, attackCooldownMs: 900 },
  attacker: { hpFactor: 0.8, attackFactor: 0.25, range: 40, speed: 100, attackCooldownMs: 700 },
  shooter: { hpFactor: 0.55, attackFactor: 0.2, range: 220, speed: 60, attackCooldownMs: 1000 },
  hero: { hpFactor: 6, attackFactor: 0.45, range: 60, speed: 75, attackCooldownMs: 700 },
};

/** The highest level a unit can unlock at: ten levels, the boss and six bonus levels. */
export const LAST_LEVEL = 17;
