import { describe, expect, it } from 'vitest';
import creatures from '../../public/data/creatures.json';
import units from '../../public/data/units.json';
import { buyUnit, createBattle, outcomeFor, stepBattle, unitCost, type BattleState } from './battle';
import { createFighter } from './combat';
import { buildRoster } from './roster';
import {
  BASE_HALF_WIDTH,
  BASE_MAX_HP,
  COMPUTER,
  RED_BASE_X,
  BLUE_BASE_X,
  STARTING_GOLD,
  STICK_FIGHTER,
  UNIT_COST,
} from './rules';

const roster = buildRoster(creatures, units, () => {});
const torchGuy = roster.find((u) => u.id === 'torch-guy')!;

function runFor(state: BattleState, ms: number, stepMs = 16): BattleState {
  let s = state;
  for (let t = 0; t < ms; t += stepMs) s = stepBattle(s, Math.min(stepMs, ms - t));
  return s;
}

describe('buying units', () => {
  it('takes the miner cost and adds a miner', () => {
    const s = buyUnit(createBattle(), 'miner');
    expect(s.gold).toBe(STARTING_GOLD - UNIT_COST.miner);
    expect(s.miners).toHaveLength(1);
  });

  it('takes the stick fighter cost and adds a Blue fighter', () => {
    const s = buyUnit(createBattle(), 'stick-fighter');
    expect(s.gold).toBe(STARTING_GOLD - UNIT_COST['stick-fighter']);
    expect(s.fighters).toHaveLength(1);
    expect(s.fighters[0].side).toBe('blue');
  });

  it('spends nothing and spawns nothing without enough gold', () => {
    const poor = { ...createBattle(), gold: UNIT_COST.miner - 1 };
    expect(buyUnit(poor, 'miner')).toBe(poor);
    const broke = { ...createBattle(), gold: UNIT_COST['stick-fighter'] - 1 };
    expect(buyUnit(broke, 'stick-fighter')).toBe(broke);
  });

  it('gives every unit its own id', () => {
    let s = createBattle();
    s = buyUnit(s, 'miner');
    s = buyUnit(s, 'stick-fighter');
    expect(s.miners[0].id).not.toBe(s.fighters[0].id);
  });

  it('does nothing once the battle is over', () => {
    const over: BattleState = { ...createBattle(), outcome: 'won' };
    expect(buyUnit(over, 'miner')).toBe(over);
  });
});

describe('buying creature units', () => {
  const rich = (over: Partial<BattleState> = {}): BattleState => ({ ...createBattle({ roster }), gold: 1000, ...over });

  it('takes the creature cost and spawns it at the Blue base with its own stats and colour', () => {
    const s = buyUnit(rich(), 'torch-guy');
    expect(s.gold).toBe(1000 - torchGuy.cost);
    expect(s.fighters).toHaveLength(1);
    expect(s.fighters[0]).toMatchObject({
      side: 'blue',
      unit: 'torch-guy',
      colour: 'fire',
      x: BLUE_BASE_X + BASE_HALF_WIDTH,
      hp: torchGuy.stats.maxHp,
      maxHp: torchGuy.stats.maxHp,
      attack: torchGuy.stats.attack,
      range: torchGuy.stats.range,
      speed: torchGuy.stats.speed,
    });
  });

  it('spends nothing and spawns nothing without enough gold', () => {
    const poor = rich({ gold: torchGuy.cost - 1 });
    expect(buyUnit(poor, 'torch-guy')).toBe(poor);
  });

  it('lets the player buy every roster unit, the miner and the stick fighter unless told otherwise', () => {
    const s = createBattle({ roster });
    expect(s.buyable).toEqual(['miner', 'stick-fighter', ...roster.map((u) => u.id)]);
    expect(createBattle().buyable).toEqual(['miner', 'stick-fighter']);
  });

  it('refuses a unit that is not on the buyable list, however much gold there is', () => {
    const s = rich({ buyable: ['miner', 'stick-fighter', 'torch-guy'] });
    expect(buyUnit(s, 'puddlefin')).toBe(s);
    expect(buyUnit(s, 'torch-guy').fighters).toHaveLength(1);
    const noMiners = rich({ buyable: ['stick-fighter'] });
    expect(buyUnit(noMiners, 'miner')).toBe(noMiners);
  });

  it('refuses a unit nobody has heard of', () => {
    const s = rich({ buyable: ['miner', 'stick-fighter', 'no-such-creature'] });
    expect(buyUnit(s, 'no-such-creature')).toBe(s);
  });

  it('knows what each unit costs', () => {
    const s = createBattle({ roster });
    expect(unitCost(s, 'miner')).toBe(UNIT_COST.miner);
    expect(unitCost(s, 'stick-fighter')).toBe(UNIT_COST['stick-fighter']);
    expect(unitCost(s, 'torch-guy')).toBe(torchGuy.cost);
    expect(unitCost(s, 'no-such-creature')).toBeUndefined();
  });

  it('keeps the roster and the buyable list as the battle runs', () => {
    const s = stepBattle(rich({ buyable: ['miner', 'torch-guy'] }), 16);
    expect(s.roster).toBe(roster);
    expect(s.buyable).toEqual(['miner', 'torch-guy']);
  });

  it('a Blue fire creature beats a Red stick fighter faster than a Blue stick fighter does', () => {
    const duel = (unit: string): number => {
      let s = buyUnit(rich(), unit);
      s = { ...s, fighters: [...s.fighters, createFighter(99, 'red', 400, STICK_FIGHTER)], nextId: 100 };
      let ms = 0;
      while (s.fighters.some((f) => f.id === 99) && ms < 60_000) {
        s = stepBattle({ ...s, computerMsUntilNext: 1e9 }, 16);
        ms += 16;
      }
      return ms;
    };
    expect(duel('torch-guy')).toBeLessThan(duel('stick-fighter'));
  });
});

describe('a running battle', () => {
  it('raises the gold counter when a miner comes back from the mine', () => {
    const start = buyUnit(createBattle(), 'miner');
    const later = runFor(start, 7000);
    expect(later.gold).toBeGreaterThan(start.gold);
  });

  it('has the computer send a Red fighter on its timer', () => {
    const before = runFor(createBattle(), COMPUTER.firstWaveMs - 100);
    expect(before.fighters.filter((f) => f.side === 'red')).toHaveLength(0);
    const after = runFor(createBattle(), COMPUTER.firstWaveMs + 100);
    expect(after.fighters.filter((f) => f.side === 'red')).toHaveLength(1);
  });

  it('is won when Red base reaches zero', () => {
    const s: BattleState = {
      ...createBattle(),
      bases: { blue: BASE_MAX_HP, red: 5 },
      fighters: [createFighter(1, 'blue', RED_BASE_X - 60, STICK_FIGHTER)],
      nextId: 2,
    };
    expect(stepBattle(s, 16).outcome).toBe('won');
  });

  it('is lost when Blue base reaches zero', () => {
    const s: BattleState = {
      ...createBattle(),
      bases: { blue: 5, red: BASE_MAX_HP },
      fighters: [createFighter(1, 'red', BLUE_BASE_X + 60, STICK_FIGHTER)],
      nextId: 2,
    };
    expect(stepBattle(s, 16).outcome).toBe('lost');
  });

  it('stops changing once it is over', () => {
    const over: BattleState = { ...createBattle(), outcome: 'lost' };
    expect(stepBattle(over, 1000)).toBe(over);
  });

  it('is lost if the player does nothing', () => {
    expect(runFor(createBattle(), 5 * 60_000, 50).outcome).toBe('lost');
  });

  it('can be won by a player who buys miners and fighters', () => {
    let s = createBattle();
    s = buyUnit(s, 'miner');
    s = buyUnit(s, 'miner');
    for (let t = 0; t < 10 * 60_000 && s.outcome === 'playing'; t += 50) {
      s = buyUnit(s, 'stick-fighter');
      s = stepBattle(s, 50);
    }
    expect(s.outcome).toBe('won');
  });
});

describe('outcome', () => {
  it('reads the base health', () => {
    expect(outcomeFor({ blue: 10, red: 10 })).toBe('playing');
    expect(outcomeFor({ blue: 10, red: 0 })).toBe('won');
    expect(outcomeFor({ blue: 0, red: 10 })).toBe('lost');
  });
});
