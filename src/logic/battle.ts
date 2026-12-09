import { stepCombat, createFighter, isDefeated, type Fighter, type BaseHealth } from './combat';
import { pickUnit, stepComputer } from './computer';
import { addGold, createMiner, spendGold, stepMiner, type Miner } from './gold';
import { LEVELS, type LevelDef } from './levels';
import { nextRandom } from './rng';
import type { UnitDef } from './roster';
import {
  BASE_HALF_WIDTH,
  BASE_MAX_HP,
  BLUE_BASE_X,
  MINE_X,
  RED_BASE_X,
  STARTING_GOLD,
  STICK_FIGHTER,
  UNIT_COST,
  type Side,
} from './rules';

export type Outcome = 'playing' | 'won' | 'lost';

export interface BattleState {
  gold: number;
  miners: Miner[];
  fighters: Fighter[];
  bases: BaseHealth;
  computerMsUntilNext: number;
  nextId: number;
  outcome: Outcome;
  /** Every creature unit the game knows, from creatures.json and units.json. */
  roster: readonly UnitDef[];
  /** What the player may buy in this battle: 'miner', 'stick-fighter' and creature ids. */
  buyable: readonly string[];
  /** The level being played: it says what Red sends and how often. */
  level: LevelDef;
  /** Full health of each base, for the health bars. */
  baseMax: BaseHealth;
  /** Seed for the next random number (which unit Red sends). */
  rngSeed: number;
  /** Time until Red's boss comes out, or null when the level has no boss or it has already come. */
  bossLeftMs: number | null;
}

export interface BattleSetup {
  roster?: readonly UnitDef[];
  /** Defaults to the miner, the stick fighter and every roster unit. */
  buyable?: readonly string[];
  /** Defaults to level 1. */
  level?: LevelDef;
  /** Seed for the battle's random numbers. The same seed gives the same battle. */
  seed?: number;
}

export function createBattle(setup: BattleSetup = {}): BattleState {
  const roster = setup.roster ?? [];
  const level = setup.level ?? LEVELS[0];
  const baseMax = { blue: BASE_MAX_HP, red: level.redBaseHp };
  return {
    level,
    baseMax,
    rngSeed: (setup.seed ?? 1) | 0,
    bossLeftMs: level.boss ? level.boss.atMs : null,
    roster,
    buyable: setup.buyable ?? ['miner', 'stick-fighter', ...roster.map((u) => u.id)],
    gold: STARTING_GOLD,
    miners: [],
    fighters: [],
    bases: { ...baseMax },
    computerMsUntilNext: level.firstWaveMs,
    nextId: 1,
    outcome: 'playing',
  };
}

/** Where a new unit appears: just in front of its base. */
const BLUE_SPAWN_X = BLUE_BASE_X + BASE_HALF_WIDTH;
const RED_SPAWN_X = RED_BASE_X - BASE_HALF_WIDTH;

/** A new fighter of this kind: a creature unit when the roster has it, otherwise a stick fighter. */
function spawnFighter(roster: readonly UnitDef[], kind: string, id: number, side: Side, x: number): Fighter {
  const creature = roster.find((u) => u.id === kind);
  return creature
    ? createFighter(id, side, x, creature.stats, { unit: creature.id, colour: creature.colour })
    : createFighter(id, side, x, STICK_FIGHTER);
}

/** The gold a unit costs, or undefined when there is no such unit. */
export function unitCost(state: BattleState, kind: string): number | undefined {
  if (kind === 'miner' || kind === 'stick-fighter') return UNIT_COST[kind];
  return state.roster.find((u) => u.id === kind)?.cost;
}

/**
 * The player taps a unit button. With enough gold the cost is taken and the unit appears at the
 * Blue base; without it, or for a unit that is not buyable in this battle, nothing is spent and
 * nothing appears (the same state object comes back).
 */
export function buyUnit(state: BattleState, kind: string): BattleState {
  if (state.outcome !== 'playing' || !state.buyable.includes(kind)) return state;
  const cost = unitCost(state, kind);
  if (cost === undefined) return state;
  const purchase = spendGold(state.gold, cost);
  if (!purchase.ok) return state;

  const id = state.nextId;
  if (kind === 'miner') {
    return {
      ...state,
      gold: purchase.gold,
      nextId: id + 1,
      miners: [...state.miners, createMiner(id, BLUE_SPAWN_X)],
    };
  }
  return {
    ...state,
    gold: purchase.gold,
    nextId: id + 1,
    fighters: [...state.fighters, spawnFighter(state.roster, kind, id, 'blue', BLUE_SPAWN_X)],
  };
}

export function outcomeFor(bases: BaseHealth): Outcome {
  if (isDefeated(bases.red)) return 'won';
  if (isDefeated(bases.blue)) return 'lost';
  return 'playing';
}

/** Advance the whole battle by dtMs: miners dig, the computer sends fighters, fighters march and fight. */
export function stepBattle(state: BattleState, dtMs: number): BattleState {
  if (state.outcome !== 'playing') return state;

  let gold = state.gold;
  const miners = state.miners.map((m) => {
    const r = stepMiner(m, dtMs, { baseX: BLUE_SPAWN_X, mineX: MINE_X });
    gold = addGold(gold, r.delivered);
    return r.miner;
  });

  let nextId = state.nextId;
  let rngSeed = state.rngSeed;
  const computer = stepComputer(state.computerMsUntilNext, dtMs, state.level.intervalMs);
  const fighters = [...state.fighters];
  for (let i = 0; i < computer.spawn; i++) {
    const roll = nextRandom(rngSeed);
    rngSeed = roll.seed;
    fighters.push(spawnFighter(state.roster, pickUnit(state.level.red, roll.value), nextId++, 'red', RED_SPAWN_X));
  }

  let bossLeftMs = state.bossLeftMs;
  if (bossLeftMs !== null && state.level.boss) {
    bossLeftMs -= dtMs;
    if (bossLeftMs <= 0) {
      fighters.push(spawnFighter(state.roster, state.level.boss.unit, nextId++, 'red', RED_SPAWN_X));
      bossLeftMs = null;
    }
  }

  const combat = stepCombat(fighters, state.bases, dtMs, {
    blueBaseX: BLUE_BASE_X,
    redBaseX: RED_BASE_X,
    baseHalfWidth: BASE_HALF_WIDTH,
  });

  return {
    ...state,
    gold,
    miners,
    fighters: combat.fighters,
    bases: combat.bases,
    computerMsUntilNext: computer.msUntilNext,
    nextId,
    rngSeed,
    bossLeftMs,
    outcome: outcomeFor(combat.bases),
  };
}
