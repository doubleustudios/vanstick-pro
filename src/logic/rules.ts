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
