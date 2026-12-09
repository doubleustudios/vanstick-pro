import { describe, expect, it } from 'vitest';
import creatures from '../../public/data/creatures.json';
import units from '../../public/data/units.json';
import { buyUnit, createBattle, outcomeFor, stepBattle, unitCost, type BattleState } from './battle';
import { createFighter } from './combat';
import { LEVELS, buyableUnits, levelByNumber, winLevel } from './levels';
import { newSave } from './save';
import { buildRoster } from './roster';
import { shinyArt } from './shiny';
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

describe('a battle in a level', () => {
  /** Every Red unit that appears while nobody plays, in the order it appeared. */
  function redArmy(level: number, seed: number, ms = 45_000, withRoster = roster): { unit: string; maxHp: number }[] {
    let s = createBattle({ roster: withRoster, level: levelByNumber(level), seed });
    const seen = new Map<number, { unit: string; maxHp: number }>();
    for (let t = 0; t < ms; t += 50) {
      s = stepBattle(s, 50);
      for (const f of s.fighters) if (f.side === 'red') seen.set(f.id, { unit: f.unit, maxHp: f.maxHp });
    }
    return [...seen.values()];
  }

  it('is level 1 unless told otherwise', () => {
    expect(createBattle().level).toBe(LEVELS[0]);
  });

  it("starts with the level's timer and Red base health", () => {
    const level = levelByNumber(5)!;
    const s = createBattle({ roster, level });
    expect(s.level).toBe(level);
    expect(s.computerMsUntilNext).toBe(level.firstWaveMs);
    expect(s.bases).toEqual({ blue: BASE_MAX_HP, red: level.redBaseHp });
    expect(s.baseMax).toEqual({ blue: BASE_MAX_HP, red: level.redBaseHp });
  });

  it('sends only stick fighters in level 1, whatever the seed', () => {
    for (const seed of [1, 2, 3]) {
      const army = redArmy(1, seed);
      expect(army.length).toBeGreaterThan(2);
      expect(new Set(army.map((u) => u.unit))).toEqual(new Set(['stick-fighter']));
    }
  });

  it("sends units from the level's mix, as real creature units with their own stats", () => {
    const level = levelByNumber(2)!;
    const army = redArmy(2, 7, 90_000);
    const allowed = new Set(level.red.map((e) => e.unit));
    expect(army.length).toBeGreaterThanOrEqual(3);
    for (const u of army) expect(allowed.has(u.unit)).toBe(true);
    const creature = army.find((u) => u.unit !== 'stick-fighter')!;
    expect(creature).toBeDefined();
    expect(creature.maxHp).toBe(roster.find((d) => d.id === creature.unit)!.stats.maxHp);
  });

  it('plays out the same way for the same seed and differently for another', () => {
    const units = (seed: number) => redArmy(10, seed, 60_000).map((u) => u.unit);
    expect(units(11)).toEqual(units(11));
    expect(units(11)).not.toEqual(units(12));
  });

  it('sends a stick fighter in place of a creature the game does not have', () => {
    const army = redArmy(2, 7, 45_000, []);
    expect(army.length).toBeGreaterThan(2);
    expect(new Set(army.map((u) => u.unit))).toEqual(new Set(['stick-fighter']));
  });

  it('a Red creature starts at the Red base and marches left', () => {
    let s = createBattle({ roster, level: levelByNumber(3), seed: 3 });
    while (!s.fighters.some((f) => f.side === 'red')) s = stepBattle(s, 50);
    const first = s.fighters.find((f) => f.side === 'red')!;
    expect(first.x).toBeLessThanOrEqual(RED_BASE_X - BASE_HALF_WIDTH);
    const later = stepBattle(s, 500).fighters.find((f) => f.id === first.id)!;
    expect(later.x).toBeLessThan(first.x);
  });
});

describe('the boss battle', () => {
  const boss = levelByNumber(11)!;

  it('Red fields one Super Shadehog, with more health than any other unit in the battle', () => {
    let s = createBattle({ roster, level: boss, seed: 2 });
    const seen = new Map<number, { unit: string; side: string; maxHp: number }>();
    for (let t = 0; t < boss.boss!.atMs + 5000; t += 50) {
      if (t < boss.boss!.atMs - 100) expect(s.fighters.some((f) => f.unit === 'super-shadehog')).toBe(false);
      // keep both bases standing so the whole stretch is played
      s = stepBattle({ ...s, bases: { ...s.baseMax } }, 50);
      for (const f of s.fighters) seen.set(f.id, { unit: f.unit, side: f.side, maxHp: f.maxHp });
    }
    const all = [...seen.values()];
    const bosses = all.filter((f) => f.unit === 'super-shadehog');
    expect(bosses).toHaveLength(1);
    expect(bosses[0].side).toBe('red');
    for (const other of all.filter((f) => f.unit !== 'super-shadehog')) {
      expect(bosses[0].maxHp).toBeGreaterThan(other.maxHp);
    }
    for (const u of roster.filter((d) => d.id !== 'super-shadehog')) expect(bosses[0].maxHp).toBeGreaterThan(u.stats.maxHp);
  });

  it('other levels have no boss', () => {
    let s = createBattle({ roster, level: levelByNumber(10), seed: 2 });
    for (let t = 0; t < 120_000; t += 100) {
      s = stepBattle({ ...s, bases: { ...s.baseMax } }, 100);
      expect(s.fighters.some((f) => f.unit === 'super-shadehog')).toBe(false);
    }
  });
});

describe('every campaign level', () => {
  /**
   * A simple player with the units a child would have on reaching this level:
   * three miners first, then its three newest fighting units, one after another.
   */
  function simplePlayer(level: number, seed: number): BattleState {
    let save = newSave();
    for (let n = 1; n < level; n++) save = winLevel(save, n, roster);
    const buyable = buyableUnits(save, roster);
    const army = buyable.filter((u) => u !== 'miner').slice(-3);
    let bought = 0;
    let s = createBattle({ roster, level: levelByNumber(level), seed, buyable });
    for (let t = 0; t < 12 * 60_000 && s.outcome === 'playing'; t += 100) {
      const before = s;
      if (s.miners.length < 3) s = buyUnit(s, 'miner');
      else {
        s = buyUnit(s, army[bought % army.length]);
        if (s !== before) bought++;
      }
      s = stepBattle(s, 100);
    }
    return s;
  }

  for (const level of LEVELS) {
    it(`level ${level.number} is lost by a player who does nothing`, () => {
      let s = createBattle({ roster, level, seed: 5 });
      for (let t = 0; t < 10 * 60_000 && s.outcome === 'playing'; t += 100) s = stepBattle(s, 100);
      expect(s.outcome).toBe('lost');
    });

    it(`level ${level.number} can be won with three miners and a mix of the newest units`, () => {
      for (const seed of [1, 2, 3]) expect(simplePlayer(level.number, seed).outcome).toBe('won');
    });
  }
});

describe('shiny creatures', () => {
  const shinies = [...shinyArt(creatures).keys()];

  /** Buy the same unit many times with endless gold; give back what was spawned. */
  function buyMany(unit: string, times: number, seed: number, withShinies: readonly string[] | 'not told' = shinies) {
    const setup = withShinies === 'not told' ? { roster, seed } : { roster, seed, shinies: withShinies };
    let s: BattleState = { ...createBattle(setup), gold: 1e9 };
    for (let i = 0; i < times; i++) s = buyUnit(s, unit);
    return s;
  }

  it('about 1 in 20 of a creature with shiny art spawns shiny, with a fixed seed', () => {
    const fighters = buyMany('torch-guy', 2000, 77).fighters;
    const shiny = fighters.filter((f) => f.shiny).length;
    expect(fighters).toHaveLength(2000);
    expect(shiny).toBeGreaterThan(60); // 100 expected
    expect(shiny).toBeLessThan(140);
  });

  it('a shiny has exactly the stats of the normal creature', () => {
    const fighters = buyMany('torch-guy', 400, 77).fighters;
    const strip = (f: (typeof fighters)[number]) => ({ ...f, id: 0, shiny: false });
    const normal = strip(fighters.find((f) => !f.shiny)!);
    const shiny = fighters.filter((f) => f.shiny);
    expect(shiny.length).toBeGreaterThan(0);
    for (const f of shiny) expect(strip(f)).toEqual(normal);
  });

  it('a creature with no shiny art always spawns in its normal form', () => {
    for (const unit of ['puddlefin', 'bubbloo', 'super-shadehog', 'stick-fighter']) {
      const fighters = buyMany(unit, 600, 5).fighters;
      expect(fighters).toHaveLength(600);
      expect(fighters.some((f) => f.shiny)).toBe(false);
    }
  });

  it('a miner can be a Shiny Rock Man, and digs the same', () => {
    const miners = buyMany('miner', 2000, 9).miners;
    const shiny = miners.filter((m) => m.shiny).length;
    expect(shiny).toBeGreaterThan(60);
    expect(shiny).toBeLessThan(140);
    expect(buyMany('miner', 600, 9, ['torch-guy']).miners.some((m) => m.shiny)).toBe(false);
  });

  it('nothing is shiny when the battle is not told which creatures have shiny art', () => {
    expect(buyMany('torch-guy', 600, 77, 'not told').fighters.some((f) => f.shiny)).toBe(false);
    expect(buyMany('miner', 600, 77, 'not told').miners.some((m) => m.shiny)).toBe(false);
  });

  it("Red's creatures can be shiny too, but only the ones with shiny art", () => {
    let s = createBattle({ roster, level: levelByNumber(10), seed: 4, shinies });
    const seen = new Map<number, { unit: string; shiny: boolean }>();
    for (let t = 0; t < 40 * 60_000; t += 200) {
      s = stepBattle({ ...s, bases: { ...s.baseMax }, fighters: s.fighters.filter((f) => f.x > 700) }, 200);
      for (const f of s.fighters) seen.set(f.id, { unit: f.unit, shiny: f.shiny });
    }
    const red = [...seen.values()];
    const withArt = red.filter((f) => shinies.includes(f.unit));
    expect(withArt.length).toBeGreaterThan(100);
    const share = withArt.filter((f) => f.shiny).length / withArt.length;
    expect(share).toBeGreaterThan(0.01);
    expect(share).toBeLessThan(0.12);
    expect(red.filter((f) => !shinies.includes(f.unit)).some((f) => f.shiny)).toBe(false);
  });

  it('the same seed gives the same shinies, and shinies do not change which units Red sends', () => {
    const which = (s: BattleState) => s.fighters.map((f, i) => (f.shiny ? i : -1)).filter((i) => i >= 0);
    expect(which(buyMany('torch-guy', 300, 21))).toEqual(which(buyMany('torch-guy', 300, 21)));
    expect(which(buyMany('torch-guy', 300, 21))).not.toEqual(which(buyMany('torch-guy', 300, 22)));

    const redUnits = (withShinies: readonly string[] | undefined) => {
      let s = createBattle({ roster, level: levelByNumber(10), seed: 4, shinies: withShinies });
      const units: string[] = [];
      const ids = new Set<number>();
      for (let t = 0; t < 120_000; t += 100) {
        s = stepBattle({ ...s, bases: { ...s.baseMax } }, 100);
        for (const f of s.fighters) {
          if (!ids.has(f.id)) units.push(f.unit);
          ids.add(f.id);
        }
      }
      return units;
    };
    expect(redUnits(shinies)).toEqual(redUnits(undefined));
  });
});
