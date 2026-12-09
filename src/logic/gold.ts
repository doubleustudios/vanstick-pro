import { MINER } from './rules';

/** The VanMon creature that digs the gold: miners are drawn as Rock Man. */
export const MINER_SPECIES = 'rock-man';

export function canAfford(gold: number, cost: number): boolean {
  return gold >= cost;
}

export interface Purchase {
  /** True when the gold was spent. */
  ok: boolean;
  /** The gold left afterwards: unchanged when ok is false. */
  gold: number;
}

/** Spend cost from gold if there is enough; otherwise spend nothing. */
export function spendGold(gold: number, cost: number): Purchase {
  if (cost < 0 || !canAfford(gold, cost)) return { ok: false, gold };
  return { ok: true, gold: gold - cost };
}

export function addGold(gold: number, amount: number): number {
  return gold + Math.max(0, amount);
}

export type MinerState = 'to-mine' | 'mining' | 'to-base';

export interface Miner {
  id: number;
  x: number;
  state: MinerState;
  /** Time left mining, in ms (only used while state is 'mining'). */
  mineLeftMs: number;
  carrying: number;
  /** A Shiny Rock Man: it looks different and sparkles, and digs exactly the same. */
  shiny: boolean;
}

export interface MinerPath {
  baseX: number;
  mineX: number;
}

export interface MinerSettings {
  speed: number;
  mineTimeMs: number;
  load: number;
}

export function createMiner(id: number, baseX: number, shiny = false): Miner {
  return { id, x: baseX, state: 'to-mine', mineLeftMs: 0, carrying: 0, shiny };
}

function moveToward(x: number, target: number, step: number): number {
  if (Math.abs(target - x) <= step) return target;
  return x + Math.sign(target - x) * step;
}

/**
 * Advance one miner by dtMs. A miner walks to the mine, digs for a while,
 * walks back and hands over its load. `delivered` is the gold that reached
 * the base during this step (0 on most steps).
 */
export function stepMiner(
  miner: Miner,
  dtMs: number,
  path: MinerPath,
  settings: MinerSettings = MINER,
): { miner: Miner; delivered: number } {
  let m = { ...miner };
  let delivered = 0;
  let timeLeft = dtMs;

  // Loop so that a large dt can carry a miner through more than one phase.
  for (let guard = 0; timeLeft > 0 && guard < 8; guard++) {
    if (m.state === 'to-mine') {
      const dist = Math.abs(path.mineX - m.x);
      const reach = (settings.speed * timeLeft) / 1000;
      if (reach < dist) {
        m.x = moveToward(m.x, path.mineX, reach);
        timeLeft = 0;
      } else {
        timeLeft -= (dist / settings.speed) * 1000;
        m = { ...m, x: path.mineX, state: 'mining', mineLeftMs: settings.mineTimeMs };
      }
    } else if (m.state === 'mining') {
      if (timeLeft < m.mineLeftMs) {
        m.mineLeftMs -= timeLeft;
        timeLeft = 0;
      } else {
        timeLeft -= m.mineLeftMs;
        m = { ...m, mineLeftMs: 0, state: 'to-base', carrying: settings.load };
      }
    } else {
      const dist = Math.abs(path.baseX - m.x);
      const reach = (settings.speed * timeLeft) / 1000;
      if (reach < dist) {
        m.x = moveToward(m.x, path.baseX, reach);
        timeLeft = 0;
      } else {
        timeLeft -= (dist / settings.speed) * 1000;
        delivered += m.carrying;
        m = { ...m, x: path.baseX, state: 'to-mine', carrying: 0 };
      }
    }
  }

  return { miner: m, delivered };
}
