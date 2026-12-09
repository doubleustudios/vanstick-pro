import { describe, expect, it } from 'vitest';
import { addGold, canAfford, createMiner, spendGold, stepMiner, type Miner } from './gold';

const path = { baseX: 100, mineX: 300 };
const settings = { speed: 100, mineTimeMs: 1000, load: 25 };
// 200 px each way at 100 px/s = 2000 ms, plus 1000 ms digging: one trip is 5000 ms.

function run(miner: Miner, totalMs: number, stepMs = 16) {
  let m = miner;
  let delivered = 0;
  for (let t = 0; t < totalMs; t += stepMs) {
    const r = stepMiner(m, Math.min(stepMs, totalMs - t), path, settings);
    m = r.miner;
    delivered += r.delivered;
  }
  return { miner: m, delivered };
}

describe('spending gold', () => {
  it('can afford a cost equal to the gold', () => {
    expect(canAfford(50, 50)).toBe(true);
    expect(canAfford(49, 50)).toBe(false);
  });

  it('takes the cost when there is enough gold', () => {
    expect(spendGold(150, 50)).toEqual({ ok: true, gold: 100 });
  });

  it('spends nothing when there is not enough gold', () => {
    expect(spendGold(40, 50)).toEqual({ ok: false, gold: 40 });
  });

  it('refuses a negative cost', () => {
    expect(spendGold(40, -10)).toEqual({ ok: false, gold: 40 });
  });

  it('adds gold, ignoring negative amounts', () => {
    expect(addGold(10, 25)).toBe(35);
    expect(addGold(10, -5)).toBe(10);
  });
});

describe('miners', () => {
  it('start at the base walking to the mine, carrying nothing', () => {
    expect(createMiner(1, 100)).toEqual({ id: 1, x: 100, state: 'to-mine', mineLeftMs: 0, carrying: 0, shiny: false });
    expect(createMiner(2, 100, true).shiny).toBe(true);
  });

  it('walk toward the mine', () => {
    const { miner, delivered } = stepMiner(createMiner(1, 100), 500, path, settings);
    expect(miner.x).toBeCloseTo(150);
    expect(miner.state).toBe('to-mine');
    expect(delivered).toBe(0);
  });

  it('dig at the mine, then carry the load home', () => {
    const atMine = run(createMiner(1, 100), 2500).miner;
    expect(atMine.state).toBe('mining');
    expect(atMine.x).toBe(300);

    const goingHome = run(createMiner(1, 100), 3500).miner;
    expect(goingHome.state).toBe('to-base');
    expect(goingHome.carrying).toBe(25);
    expect(goingHome.x).toBeLessThan(300);
  });

  it('deliver gold only when they get back to the base', () => {
    expect(run(createMiner(1, 100), 4900).delivered).toBe(0);
    const back = run(createMiner(1, 100), 5100);
    expect(back.delivered).toBe(25);
    expect(back.miner.carrying).toBe(0);
    expect(back.miner.state).toBe('to-mine');
  });

  it('raise the gold each trip', () => {
    expect(run(createMiner(1, 100), 15100).delivered).toBe(75);
  });

  it('give the same result for one big step as for many small ones', () => {
    const big = stepMiner(createMiner(1, 100), 5100, path, settings);
    expect(big.delivered).toBe(25);
    expect(big.miner.state).toBe('to-mine');
    expect(big.miner.x).toBeCloseTo(110);
  });
});
