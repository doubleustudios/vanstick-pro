import { describe, expect, it } from 'vitest';
import creatures from '../../public/data/creatures.json';
import units from '../../public/data/units.json';
import { nextRandom } from './rng';
import { buildRoster } from './roster';
import { SHINY_ODDS, rollShiny, shinyArt } from './shiny';

const roster = buildRoster(creatures, units, () => {});
const art = shinyArt(creatures);

describe('which creatures have shiny art', () => {
  it('is every creature with a "shiny-<id>" species in creatures.json', () => {
    expect(art.get('torch-guy')).toEqual({ id: 'shiny-torch-guy', image: 'shiny-torch-guy.svg' });
    expect(art.get('rock-man')).toEqual({ id: 'shiny-rock-man', image: 'shiny-rock-man.svg' });
    expect([...art.keys()].sort()).toEqual(
      ['accelerator', 'rock-man', 'rollout', 'shadehog', 'sproutle', 'torch-guy', 'twintail', 'zappit', 'zoomhog'].sort(),
    );
  });

  it('has nothing for a creature VanMon drew no shiny for', () => {
    expect(art.has('puddlefin')).toBe(false);
    expect(art.has('super-shadehog')).toBe(false);
    expect(art.has('shiny-torch-guy')).toBe(false); // a shiny has no shiny of its own
  });

  it('seven of the sixteen units have one', () => {
    expect(roster.filter((u) => art.has(u.id)).map((u) => u.id).sort()).toEqual(
      ['accelerator', 'rollout', 'shadehog', 'sproutle', 'torch-guy', 'twintail', 'zoomhog'].sort(),
    );
  });

  it('ignores a shiny whose normal creature is missing, and data that is not the right shape', () => {
    const odd = shinyArt({
      species: [
        { id: 'shiny-ghost', image: 'shiny-ghost.svg' },
        { id: 'blob', image: 'blob.svg' },
        { id: 'shiny-blob', image: 'shiny-blob.svg' },
        { id: 'shiny-noimage' },
        'nonsense',
      ],
    });
    expect([...odd.keys()]).toEqual(['blob']);
    expect(shinyArt(null).size).toBe(0);
    expect(shinyArt({ species: 'nope' }).size).toBe(0);
  });
});

describe('the shiny roll', () => {
  it('is 1 in 20', () => {
    expect(SHINY_ODDS).toBe(20);
    expect(rollShiny(0, true)).toBe(true);
    expect(rollShiny(0.0499, true)).toBe(true);
    expect(rollShiny(0.05, true)).toBe(false);
    expect(rollShiny(0.999, true)).toBe(false);
  });

  it('is never shiny without shiny art, whatever the roll', () => {
    for (const roll of [0, 0.01, 0.049, 0.5, 0.999]) expect(rollShiny(roll, false)).toBe(false);
  });

  it('comes up about 1 time in 20 with a fixed seed', () => {
    let seed = 2026;
    let shiny = 0;
    const spawns = 4000;
    for (let i = 0; i < spawns; i++) {
      const r = nextRandom(seed);
      seed = r.seed;
      if (rollShiny(r.value, true)) shiny++;
    }
    expect(shiny).toBeGreaterThan(spawns / 20 - 50); // 200 expected
    expect(shiny).toBeLessThan(spawns / 20 + 50);
  });
});
