import { describe, expect, it } from 'vitest';
import creatures from '../../public/data/creatures.json';
import units from '../../public/data/units.json';
import { pickUnit } from './computer';
import { LEVELS, buyableUnits, isLevelOpen, levelByNumber, quizAfterWin, quizPending, unlockFor, winLevel, winQuiz } from './levels';
import { nextRandom } from './rng';
import { buildRoster } from './roster';
import { LAST_LEVEL } from './rules';
import { loadSave, newSave, writeSave, type SaveFile } from './save';

const roster = buildRoster(creatures, units, () => {});
const colourOf = (id: string) => roster.find((u) => u.id === id)?.colour;

function winAll(upTo: number): SaveFile {
  let save = newSave();
  for (let n = 1; n <= upTo; n++) save = winLevel(save, n, roster);
  return save;
}

describe('the level table', () => {
  it('has the ten campaign levels, numbered 1 to 10 in order', () => {
    expect(LEVELS.slice(0, 10).map((l) => l.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const l of LEVELS.slice(0, 10)) expect(l.kind).toBe('campaign');
    expect(levelByNumber(3)).toBe(LEVELS[2]);
    expect(levelByNumber(0)).toBeUndefined();
    expect(levelByNumber(99)).toBeUndefined();
  });

  it('level 1 is stick fighters only', () => {
    expect(LEVELS[0].red.map((e) => e.unit)).toEqual(['stick-fighter']);
  });

  it('only sends units the game has, each with a weight above zero', () => {
    for (const level of LEVELS) {
      expect(level.red.length).toBeGreaterThan(0);
      for (const entry of level.red) {
        expect(entry.weight).toBeGreaterThan(0);
        if (entry.unit !== 'stick-fighter') expect(colourOf(entry.unit), `${entry.unit} in level ${level.number}`).toBeDefined();
      }
    }
  });

  it('the Red base is never weaker in a later campaign level', () => {
    for (let i = 1; i < 10; i++) expect(LEVELS[i].redBaseHp).toBeGreaterThanOrEqual(LEVELS[i - 1].redBaseHp);
  });

  it('from level 2 on, waves never come slower in a later campaign level', () => {
    // Level 2 is where creatures first come, so its waves are a little slower than level 1's sticks.
    expect(LEVELS[1].intervalMs).toBeGreaterThan(LEVELS[0].intervalMs);
    for (let i = 2; i < 10; i++) expect(LEVELS[i].intervalMs).toBeLessThanOrEqual(LEVELS[i - 1].intervalMs);
  });

  it('the last level in the table is the last level a save may hold', () => {
    expect(Math.max(...LEVELS.map((l) => l.number))).toBe(LAST_LEVEL);
    // so winning every level gives a save that loads again
    let save = winQuiz(winAll(11), roster);
    for (let n = 12; n <= LAST_LEVEL; n++) save = winLevel(save, n, roster);
    const store = { text: '', getItem: () => store.text, setItem: (_k: string, v: string) => void (store.text = v) };
    expect(writeSave(store, save)).toBe(true);
    expect(loadSave(store)).toEqual({ save });
  });

  it('levels 2, 3 and 4 send mostly leaf, fire and water creatures: the colour the new creature beats', () => {
    const taught = { 2: 'leaf', 3: 'fire', 4: 'water' } as const;
    for (const [number, colour] of Object.entries(taught)) {
      const level = levelByNumber(Number(number))!;
      let seed = 12345;
      const sent: string[] = [];
      for (let i = 0; i < 400; i++) {
        const roll = nextRandom(seed);
        seed = roll.seed;
        sent.push(pickUnit(level.red, roll.value));
      }
      const creaturesSent = sent.filter((u) => u !== 'stick-fighter');
      const ofColour = creaturesSent.filter((u) => colourOf(u) === colour);
      expect(creaturesSent.length).toBeGreaterThan(100); // creatures really do come
      expect(ofColour.length).toBeGreaterThan(creaturesSent.length / 2);
    }
  });

  it('the creature a level unlocks beats the colour the next level sends (levels 2 to 4)', () => {
    // Win 1 -> Torch Guy (fire) for level 2's leaf; win 2 -> Puddlefin (water) for fire; win 3 -> Sproutle (leaf) for water.
    expect(unlockFor(1, roster)?.colour).toBe('fire');
    expect(unlockFor(2, roster)?.colour).toBe('water');
    expect(unlockFor(3, roster)?.colour).toBe('leaf');
  });
});

describe('unlocking', () => {
  it('each win from level 1 to 9 unlocks the next creature, in order; level 10 unlocks none', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => unlockFor(n, roster)?.name)).toEqual([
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
    expect(unlockFor(10, roster)).toBeUndefined();
  });

  it('on a new game only level 1 is open', () => {
    const save = newSave();
    expect(isLevelOpen(save, 1)).toBe(true);
    for (let n = 2; n <= 10; n++) expect(isLevelOpen(save, n)).toBe(false);
    expect(isLevelOpen(save, 0)).toBe(false);
    expect(isLevelOpen(save, 99)).toBe(false);
  });

  it('winning a level opens the next one and adds its creature', () => {
    const save = winLevel(newSave(), 1, roster);
    expect(save.levels_won).toEqual([1]);
    expect(save.unlocked).toEqual(['torch-guy']);
    expect(isLevelOpen(save, 2)).toBe(true);
    expect(isLevelOpen(save, 3)).toBe(false);
  });

  it('winning all ten gives the nine creatures in order and keeps every level open', () => {
    const save = winAll(10);
    expect(save.levels_won).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(save.unlocked).toEqual([
      'torch-guy',
      'puddlefin',
      'sproutle',
      'bubbloo',
      'shadehog',
      'rollout',
      'accelerator',
      'toastle',
      'leafbun',
    ]);
    for (let n = 1; n <= 10; n++) expect(isLevelOpen(save, n)).toBe(true);
  });

  it('winning a level again changes nothing', () => {
    const once = winLevel(newSave(), 1, roster);
    // the very same object, which is how the game knows there is nothing to save
    expect(winLevel(once, 1, roster)).toBe(once);
  });

  it('a level that is not open cannot be won', () => {
    const save = newSave();
    expect(winLevel(save, 5, roster)).toBe(save);
    expect(winLevel(save, 99, roster)).toBe(save);
  });

  it('does not change the save it was given', () => {
    const save = newSave();
    winLevel(save, 1, roster);
    expect(save).toEqual(newSave());
  });
});

describe('what the player can buy', () => {
  it('is only the miner and the stick fighter on a new game', () => {
    expect(buyableUnits(newSave(), roster)).toEqual(['miner', 'stick-fighter']);
  });

  it('adds each unlocked creature, in unlock order', () => {
    expect(buyableUnits(winAll(3), roster)).toEqual(['miner', 'stick-fighter', 'torch-guy', 'puddlefin', 'sproutle']);
    const shuffled: SaveFile = { version: 1, levels_won: [1, 2, 3], unlocked: ['sproutle', 'torch-guy', 'puddlefin'] };
    expect(buyableUnits(shuffled, roster)).toEqual(['miner', 'stick-fighter', 'torch-guy', 'puddlefin', 'sproutle']);
    // whatever order units.json lists them in
    const backwards = [...roster].reverse();
    expect(buyableUnits(shuffled, backwards)).toEqual(['miner', 'stick-fighter', 'torch-guy', 'puddlefin', 'sproutle']);
  });

  it('ignores an unlocked creature the game no longer has', () => {
    const save: SaveFile = { version: 1, levels_won: [1], unlocked: ['torch-guy', 'gone-creature'] };
    expect(buyableUnits(save, roster)).toEqual(['miner', 'stick-fighter', 'torch-guy']);
  });
});

describe('the boss level', () => {
  const boss = levelByNumber(11)!;

  it('is level 11, where Red fields Super Shadehog', () => {
    expect(boss.kind).toBe('boss');
    expect(boss.boss?.unit).toBe('super-shadehog');
    expect(boss.boss!.atMs).toBeGreaterThan(0);
    expect(unlockFor(11, roster)).toMatchObject({ id: 'super-shadehog', role: 'hero' });
  });

  it('opens only after level 10 is won', () => {
    expect(isLevelOpen(newSave(), 11)).toBe(false);
    expect(isLevelOpen(winAll(9), 11)).toBe(false);
    expect(isLevelOpen(winAll(10), 11)).toBe(true);
  });

  it('winning it is saved, but Super Shadehog is only won with the quiz', () => {
    const won = winLevel(winAll(10), 11, roster);
    expect(won.levels_won).toContain(11);
    expect(won.unlocked).not.toContain('super-shadehog');
    expect(quizPending(won, roster)).toBe(true);
    expect(buyableUnits(won, roster)).not.toContain('super-shadehog');
  });

  it('passing the quiz adds Super Shadehog to the unit buttons, last', () => {
    const done = winQuiz(winLevel(winAll(10), 11, roster), roster);
    expect(done.unlocked).toContain('super-shadehog');
    expect(done.levels_won).toContain(11);
    expect(quizPending(done, roster)).toBe(false);
    expect(buyableUnits(done, roster).at(-1)).toBe('super-shadehog');
    expect(winQuiz(done, roster)).toEqual(done);
  });

  it('there is no quiz, and no Super Shadehog, before the boss is beaten', () => {
    const before = winAll(10);
    expect(quizPending(newSave(), roster)).toBe(false);
    expect(quizPending(before, roster)).toBe(false);
    expect(winQuiz(before, roster)).toBe(before);
    const passed = winQuiz(winLevel(before, 11, roster), roster);
    expect(winQuiz(passed, roster)).toBe(passed);
  });
});

describe('the bonus levels', () => {
  const bossBeaten = () => winLevel(winAll(10), 11, roster);

  it('are the six levels 12 to 17', () => {
    const bonus = LEVELS.filter((l) => l.kind === 'bonus');
    expect(bonus.map((l) => l.number)).toEqual([12, 13, 14, 15, 16, 17]);
    expect(LEVELS.map((l) => l.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
  });

  it('unlock Emberpup, Zoomhog, Twintail, Xpeoon, Zoomhog.exe and Punchidna, one each, in that order', () => {
    expect([12, 13, 14, 15, 16, 17].map((n) => unlockFor(n, roster)?.name)).toEqual([
      'Emberpup',
      'Zoomhog',
      'Twintail',
      'Xpeoon',
      'Zoomhog.exe',
      'Punchidna',
    ]);
  });

  it('are all closed until the boss is beaten, and all six open once it is', () => {
    for (let n = 12; n <= 17; n++) {
      expect(isLevelOpen(newSave(), n)).toBe(false);
      expect(isLevelOpen(winAll(10), n)).toBe(false);
      expect(isLevelOpen(bossBeaten(), n)).toBe(true);
    }
  });

  it('do not need the quiz to be passed', () => {
    const save = bossBeaten();
    expect(quizPending(save, roster)).toBe(true);
    expect(isLevelOpen(save, 12)).toBe(true);
  });

  it('each win adds its creature, in whatever order they are played', () => {
    let save = bossBeaten();
    save = winLevel(save, 15, roster);
    expect(save.unlocked.at(-1)).toBe('xpeoon');
    save = winLevel(save, 12, roster);
    expect(save.unlocked.slice(-2)).toEqual(['xpeoon', 'emberpup']);
    expect(save.levels_won.slice(-3)).toEqual([11, 12, 15]);
    // the buttons still come in unlock order
    expect(buyableUnits(save, roster).slice(-2)).toEqual(['emberpup', 'xpeoon']);
  });

  it('winning everything gives all sixteen creatures', () => {
    let save = winQuiz(bossBeaten(), roster);
    for (let n = 12; n <= 17; n++) save = winLevel(save, n, roster);
    expect(save.unlocked).toHaveLength(16);
    expect(buyableUnits(save, roster)).toHaveLength(18);
    expect(new Set(save.unlocked).size).toBe(16);
  });

  it('each one sends the creature it gives, so the child meets it first', () => {
    for (let n = 12; n <= 17; n++) {
      const prize = unlockFor(n, roster)!;
      expect(levelByNumber(n)!.red.map((e) => e.unit)).toContain(prize.id);
    }
  });
});

describe('what comes after a win', () => {
  const bossBeaten = () => winLevel(winAll(10), 11, roster);

  it('the quiz comes after a boss win while Super Shadehog is not yet won', () => {
    expect(quizAfterWin(bossBeaten(), 11, roster)).toBe(true);
  });

  it('the map comes after any other win, even while the quiz is still to be passed', () => {
    const save = bossBeaten();
    expect(quizPending(save, roster)).toBe(true);
    expect(quizAfterWin(save, 3, roster)).toBe(false); // replaying an old level
    expect(quizAfterWin(winLevel(save, 12, roster), 12, roster)).toBe(false); // a bonus level
    expect(quizAfterWin(save, 99, roster)).toBe(false);
  });

  it('the map comes after a boss win once the quiz is passed', () => {
    expect(quizAfterWin(winQuiz(bossBeaten(), roster), 11, roster)).toBe(false);
  });

  it('the map comes after a campaign win before the boss is beaten', () => {
    expect(quizAfterWin(winAll(10), 10, roster)).toBe(false);
  });
});
