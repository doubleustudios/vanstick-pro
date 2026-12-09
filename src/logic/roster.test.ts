import { describe, expect, it, vi } from 'vitest';
import creatures from '../../public/data/creatures.json';
import units from '../../public/data/units.json';
import { buildRoster, speciesArt, statsFor, type UnitDef } from './roster';
import { ROLES, STICK_FIGHTER, type Role } from './rules';

const quiet = () => {};
const roster = buildRoster(creatures, units, quiet);
const byRole = (role: Role): UnitDef[] => roster.filter((u) => u.role === role);

const tiny = {
  moves: [],
  species: [
    { id: 'torch-guy', name: 'Torch Guy', type: 'fire', image: 'torch-guy.svg', baseStats: { hp: 50, attack: 55, defense: 45 } },
    { id: 'zappit', name: 'Zappit', type: 'electric', image: 'zappit.svg', baseStats: { hp: 45, attack: 60, defense: 45 } },
    { id: 'mystery', name: 'Mystery', type: 'purple', image: 'mystery.svg', baseStats: { hp: 45, attack: 60, defense: 45 } },
  ],
};

describe('the real roster', () => {
  it('has the nine starting creatures in unlock order, one per level 1 to 9', () => {
    const starters = roster.filter((u) => u.unlockLevel <= 9).sort((a, b) => a.unlockLevel - b.unlockLevel);
    expect(starters.map((u) => u.name)).toEqual([
      'Torch Guy',
      'Puddlefin',
      'Sproutle',
      'Bubbloo',
      'Shadehog',
      'Rollout',
      'Accelerator',
      'Toastle',
      'Leafbun',
    ]);
    expect(starters.map((u) => u.unlockLevel)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('loads every units.json entry without a warning', () => {
    const warn = vi.fn();
    expect(buildRoster(creatures, units, warn)).toHaveLength((units as { units: unknown[] }).units.length);
    expect(warn).not.toHaveBeenCalled();
  });

  it('takes name, colour and art from VanMon and role and cost from units.json', () => {
    const torch = roster.find((u) => u.id === 'torch-guy')!;
    expect(torch).toMatchObject({ name: 'Torch Guy', colour: 'fire', image: 'torch-guy.svg', role: 'attacker', cost: 80 });
  });

  it('gives each of fire, water and leaf a tank, an attacker and a shooter among the starters', () => {
    for (const colour of ['fire', 'water', 'leaf']) {
      const roles = roster.filter((u) => u.unlockLevel <= 9 && u.colour === colour).map((u) => u.role).sort();
      expect(roles).toEqual(['attacker', 'shooter', 'tank']);
    }
  });

  it('every tank has more health than every attacker', () => {
    const weakestTank = Math.min(...byRole('tank').map((u) => u.stats.maxHp));
    const toughestAttacker = Math.max(...byRole('attacker').map((u) => u.stats.maxHp));
    expect(byRole('tank').length).toBeGreaterThan(0);
    expect(byRole('attacker').length).toBeGreaterThan(0);
    expect(weakestTank).toBeGreaterThan(toughestAttacker);
  });

  it('every attacker moves faster than every tank', () => {
    const slowestAttacker = Math.min(...byRole('attacker').map((u) => u.stats.speed));
    const fastestTank = Math.max(...byRole('tank').map((u) => u.stats.speed));
    expect(slowestAttacker).toBeGreaterThan(fastestTank);
  });

  it('every shooter reaches much further than a unit that has to walk up and hit', () => {
    expect(byRole('shooter').length).toBeGreaterThan(0);
    for (const s of byRole('shooter')) {
      expect(s.stats.range).toBeGreaterThanOrEqual(3 * STICK_FIGHTER.range);
      for (const melee of [...byRole('tank'), ...byRole('attacker')]) expect(s.stats.range).toBeGreaterThan(melee.stats.range);
    }
  });
});

describe('the hero', () => {
  it('Super Shadehog has more health than any other unit, and hits hardest', () => {
    const hero = roster.find((u) => u.id === 'super-shadehog')!;
    expect(hero).toMatchObject({ role: 'hero', colour: 'fire', unlockLevel: 11 });
    for (const other of roster.filter((u) => u.id !== 'super-shadehog')) {
      expect(hero.stats.maxHp).toBeGreaterThan(other.stats.maxHp);
      expect(hero.stats.attack).toBeGreaterThan(other.stats.attack);
    }
    expect(hero.stats.maxHp).toBeGreaterThan(STICK_FIGHTER.maxHp);
  });
});

describe('role stats', () => {
  const species = (creatures as { species: { baseStats: { hp: number; attack: number; defense: number } }[] }).species;

  it('keep tanks tougher and attackers faster whichever creature gets which role', () => {
    const tankHp = species.map((s) => statsFor(s.baseStats, 'tank').maxHp);
    const attackerHp = species.map((s) => statsFor(s.baseStats, 'attacker').maxHp);
    expect(Math.min(...tankHp)).toBeGreaterThan(Math.max(...attackerHp));
    expect(ROLES.attacker.speed).toBeGreaterThan(ROLES.tank.speed);
  });

  it('make a stronger creature a stronger unit in the same role', () => {
    const weak = statsFor({ hp: 45, attack: 40, defense: 40 }, 'attacker');
    const strong = statsFor({ hp: 65, attack: 65, defense: 60 }, 'attacker');
    expect(strong.maxHp).toBeGreaterThan(weak.maxHp);
    expect(strong.attack).toBeGreaterThan(weak.attack);
  });

  it('give whole numbers, and every unit can hurt and be hurt', () => {
    for (const role of Object.keys(ROLES) as Role[]) {
      const s = statsFor({ hp: 1, attack: 1, defense: 1 }, role);
      expect(Number.isInteger(s.maxHp)).toBe(true);
      expect(Number.isInteger(s.attack)).toBe(true);
      expect(s.maxHp).toBeGreaterThanOrEqual(1);
      expect(s.attack).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('a units.json that does not match creatures.json', () => {
  it('leaves out an entry whose species is not in creatures.json, warns once, and keeps the rest', () => {
    const warn = vi.fn();
    const result = buildRoster(
      tiny,
      {
        units: [
          { species: 'torch-guy', role: 'attacker', cost: 80, unlock_level: 1 },
          { species: 'no-such-creature', role: 'tank', cost: 100, unlock_level: 2 },
        ],
      },
      warn,
    );
    expect(result.map((u) => u.id)).toEqual(['torch-guy']);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('no-such-creature');
  });

  it('leaves out entries with a bad role, cost or unlock level, or a colour the rule does not know', () => {
    const warn = vi.fn();
    const result = buildRoster(
      tiny,
      {
        units: [
          { species: 'torch-guy', role: 'wizard', cost: 80, unlock_level: 1 },
          { species: 'torch-guy', role: 'tank', cost: -5, unlock_level: 1 },
          { species: 'torch-guy', role: 'tank', cost: 80, unlock_level: 99 },
          { species: 'mystery', role: 'tank', cost: 80, unlock_level: 1 },
          'not even an object',
          { species: 'zappit', role: 'shooter', cost: 90, unlock_level: 3 },
        ],
      },
      warn,
    );
    expect(result.map((u) => u.id)).toEqual(['zappit']);
    expect(result[0].colour).toBe('electric');
    expect(warn).toHaveBeenCalledTimes(5);
  });

  it('keeps only the first entry when a species is listed twice', () => {
    const warn = vi.fn();
    const result = buildRoster(
      tiny,
      {
        units: [
          { species: 'torch-guy', role: 'attacker', cost: 80, unlock_level: 1 },
          { species: 'torch-guy', role: 'tank', cost: 100, unlock_level: 2 },
        ],
      },
      warn,
    );
    expect(result).toHaveLength(1);
    expect(result[0].role).toBe('attacker');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('gives an empty roster, with a warning and no crash, when either file is not the right shape', () => {
    for (const [c, u] of [
      [null, { units: [] }],
      [{ species: 'nope' }, { units: [] }],
      [tiny, null],
      [tiny, { units: 'nope' }],
      [undefined, undefined],
    ]) {
      const warn = vi.fn();
      expect(buildRoster(c, u, warn)).toEqual([]);
      expect(warn).toHaveBeenCalled();
    }
  });
});

describe('entries the loader must refuse', () => {
  const one = (unit: Record<string, unknown>, species: unknown[] = tiny.species) => {
    const warn = vi.fn();
    const result = buildRoster({ species }, { units: [unit] }, warn);
    return { ids: result.map((u) => u.id), warnings: warn.mock.calls.length, roster: result };
  };
  const good = { species: 'torch-guy', role: 'attacker', cost: 80, unlock_level: 1 };
  const torch = tiny.species[0];

  it('takes a good entry (so the refusals below are about the one thing that is wrong)', () => {
    expect(one(good)).toMatchObject({ ids: ['torch-guy'], warnings: 0 });
  });

  it('a second unit for a level that already unlocks one: a level gives one creature', () => {
    const warn = vi.fn();
    const result = buildRoster(
      tiny,
      {
        units: [
          { species: 'torch-guy', role: 'attacker', cost: 80, unlock_level: 3 },
          { species: 'zappit', role: 'shooter', cost: 90, unlock_level: 3 },
        ],
      },
      warn,
    );
    expect(result.map((u) => u.id)).toEqual(['torch-guy']);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('zappit');
    expect(String(warn.mock.calls[0][0])).toContain('torch-guy');
  });

  it('every unit in the real units.json has its own level', () => {
    const levels = roster.map((u) => u.unlockLevel);
    expect(new Set(levels).size).toBe(levels.length);
    expect(roster).toHaveLength((units as { units: unknown[] }).units.length);
  });

  it('a species named like the miner or the stick fighter', () => {
    for (const id of ['miner', 'stick-fighter']) {
      const result = one({ ...good, species: id }, [{ ...torch, id }]);
      expect(result).toMatchObject({ ids: [], warnings: 1 });
    }
  });

  it('a role that is only a word every object knows', () => {
    for (const role of ['constructor', 'toString', 'hasOwnProperty']) {
      expect(one({ ...good, role })).toMatchObject({ ids: [], warnings: 1 });
    }
  });

  it('a level that is not a whole number from 1 up', () => {
    for (const unlock_level of [0, -1, 1.5, '1', null]) {
      expect(one({ ...good, unlock_level })).toMatchObject({ ids: [], warnings: 1 });
    }
  });

  it('a cost that is not a real number above 0', () => {
    for (const cost of [0, Infinity, NaN, '80']) {
      expect(one({ ...good, cost })).toMatchObject({ ids: [], warnings: 1 });
    }
  });

  it('a creature with no name, no image, or base stats that are missing or not numbers', () => {
    const broken = [
      { ...torch, name: undefined },
      { ...torch, image: 7 },
      { ...torch, baseStats: undefined },
      { ...torch, baseStats: 'strong' },
      { ...torch, baseStats: { hp: 50, attack: 55 } },
      { ...torch, baseStats: { hp: 'lots', attack: 55, defense: 45 } },
      { ...torch, baseStats: { hp: 50, attack: 0, defense: 45 } },
      { ...torch, baseStats: { hp: 50, attack: 55, defense: Infinity } },
    ];
    for (const species of broken) {
      expect(one(good, [species]), JSON.stringify(species)).toMatchObject({ ids: [], warnings: 1 });
    }
  });

  it('every unit that is taken has whole, finite numbers to fight with', () => {
    for (const u of roster) {
      for (const n of [u.stats.maxHp, u.stats.attack, u.cost]) {
        expect(Number.isInteger(n) && n > 0, `${u.id}: ${n}`).toBe(true);
      }
    }
  });
});

describe('which art files to load', () => {
  it('is the id and image of every species in creatures.json', () => {
    const art = speciesArt(creatures);
    expect(art).toHaveLength((creatures as { species: unknown[] }).species.length);
    expect(art).toContainEqual({ id: 'rock-man', image: 'rock-man.svg' });
    expect(art).toContainEqual({ id: 'shiny-torch-guy', image: 'shiny-torch-guy.svg' });
  });

  it('skips anything that is not a species with an id and an image', () => {
    const art = speciesArt({
      species: [{ id: 'a', image: 'a.svg', extra: 1 }, { id: 'b' }, { image: 'c.svg' }, { id: 4, image: 'd.svg' }, null, 'e', ['f']],
    });
    expect(art).toEqual([{ id: 'a', image: 'a.svg' }]);
  });

  it('is empty when the data is not the right shape', () => {
    for (const bad of [null, undefined, 'text', [], {}, { species: 'none' }]) expect(speciesArt(bad)).toEqual([]);
  });
});
