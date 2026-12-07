import { stepCombat, createFighter, isDefeated, type Fighter, type BaseHealth } from './combat';
import { stepComputer } from './computer';
import { addGold, createMiner, spendGold, stepMiner, type Miner } from './gold';
import {
  BASE_HALF_WIDTH,
  BASE_MAX_HP,
  BLUE_BASE_X,
  COMPUTER,
  MINE_X,
  RED_BASE_X,
  STARTING_GOLD,
  STICK_FIGHTER,
  UNIT_COST,
  type UnitKind,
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
}

export function createBattle(): BattleState {
  return {
    gold: STARTING_GOLD,
    miners: [],
    fighters: [],
    bases: { blue: BASE_MAX_HP, red: BASE_MAX_HP },
    computerMsUntilNext: COMPUTER.firstWaveMs,
    nextId: 1,
    outcome: 'playing',
  };
}

/** Where a new unit appears: just in front of its base. */
const BLUE_SPAWN_X = BLUE_BASE_X + BASE_HALF_WIDTH;
const RED_SPAWN_X = RED_BASE_X - BASE_HALF_WIDTH;

/**
 * The player taps a unit button. With enough gold the cost is taken and the unit appears;
 * without it, nothing is spent and nothing appears (the same state object comes back).
 */
export function buyUnit(state: BattleState, kind: UnitKind): BattleState {
  if (state.outcome !== 'playing') return state;
  const purchase = spendGold(state.gold, UNIT_COST[kind]);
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
    fighters: [...state.fighters, createFighter(id, 'blue', BLUE_SPAWN_X, STICK_FIGHTER)],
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
  const computer = stepComputer(state.computerMsUntilNext, dtMs, COMPUTER.intervalMs);
  const fighters = [...state.fighters];
  for (let i = 0; i < computer.spawn; i++) {
    fighters.push(createFighter(nextId++, 'red', RED_SPAWN_X, STICK_FIGHTER));
  }

  const combat = stepCombat(fighters, state.bases, dtMs, {
    blueBaseX: BLUE_BASE_X,
    redBaseX: RED_BASE_X,
    baseHalfWidth: BASE_HALF_WIDTH,
  });

  return {
    gold,
    miners,
    fighters: combat.fighters,
    bases: combat.bases,
    computerMsUntilNext: computer.msUntilNext,
    nextId,
    outcome: outcomeFor(combat.bases),
  };
}
