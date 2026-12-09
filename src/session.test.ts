import { describe, expect, it, vi } from 'vitest';
import creatures from '../public/data/creatures.json';
import units from '../public/data/units.json';
import { buildRoster } from './logic/roster';
import { BACKUP_KEY, SAVE_KEY, type FoundStore } from './logic/save';
import { Session } from './session';

const roster = buildRoster(creatures, units, () => {});

/** A pretend browser storage that counts its writes. */
function storage(initial: Record<string, string> = {}, lasting = true) {
  const items = { ...initial };
  const writes: string[] = [];
  const found: FoundStore = {
    lasting,
    store: {
      getItem: (k) => (k in items ? items[k] : null),
      setItem: (k, v) => {
        writes.push(k);
        items[k] = v;
      },
    },
  };
  return { found, items, writes };
}

const saved = (items: Record<string, string>) => JSON.parse(items[SAVE_KEY]) as { levels_won: number[]; unlocked: string[] };

describe('the session', () => {
  it('starts a new game with nothing stored, without a warning and without writing', () => {
    const s = storage();
    const warn = vi.fn();
    const session = new Session(s.found, warn);
    expect(session.save).toEqual({ version: 1, levels_won: [], unlocked: [] });
    expect(warn).not.toHaveBeenCalled();
    expect(s.writes).toEqual([]);
  });

  it('a win is written at once and gives back the creature it unlocked', () => {
    const s = storage();
    const session = new Session(s.found, vi.fn());
    expect(session.win(1, roster)?.id).toBe('torch-guy');
    expect(saved(s.items)).toEqual({ version: 1, levels_won: [1], unlocked: ['torch-guy'] });
    expect(s.writes).toEqual([SAVE_KEY]);
  });

  it('winning the same level again gives nothing and writes nothing', () => {
    const s = storage();
    const session = new Session(s.found, vi.fn());
    session.win(1, roster);
    expect(session.win(1, roster)).toBeUndefined();
    expect(session.win(7, roster)).toBeUndefined(); // not open yet
    expect(s.writes).toEqual([SAVE_KEY]);
  });

  it('a second session on the same storage carries on where the first stopped', () => {
    const s = storage();
    const first = new Session(s.found, vi.fn());
    first.win(1, roster);
    first.win(2, roster);
    const second = new Session(s.found, vi.fn());
    expect(second.save.levels_won).toEqual([1, 2]);
    expect(second.win(3, roster)?.id).toBe('sproutle');
  });

  it('the boss win gives no creature; the quiz is next, and passing it saves the hero once', () => {
    const s = storage();
    const session = new Session(s.found, vi.fn());
    for (let n = 1; n <= 10; n++) session.win(n, roster);
    expect(session.quizPending(roster)).toBe(false);
    expect(session.win(11, roster)).toBeUndefined();
    expect(saved(s.items).levels_won).toContain(11);
    expect(session.quizPending(roster)).toBe(true);
    expect(session.quizAfterWin(11, roster)).toBe(true);
    expect(session.quizAfterWin(3, roster)).toBe(false);

    const before = s.writes.length;
    session.passQuiz(roster);
    expect(saved(s.items).unlocked).toContain('super-shadehog');
    expect(session.quizPending(roster)).toBe(false);
    session.passQuiz(roster);
    expect(s.writes.length).toBe(before + 1);
  });

  it('says so when the browser will not keep anything', () => {
    const warn = vi.fn();
    new Session(storage({}, false).found, warn);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('lost when the page closes');
  });

  it('an unreadable save starts a new game and says where the old one is kept', () => {
    const s = storage({ [SAVE_KEY]: 'garbage' });
    const warn = vi.fn();
    const session = new Session(s.found, warn);
    expect(session.save.levels_won).toEqual([]);
    expect(s.items[BACKUP_KEY]).toBe('garbage');
    expect(String(warn.mock.calls[0][0])).toContain(`kept under ${BACKUP_KEY}`);
  });

  it('does not claim a copy was kept when the copy could not be written', () => {
    const warn = vi.fn();
    const found: FoundStore = {
      lasting: true,
      store: {
        getItem: () => 'garbage',
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      },
    };
    const session = new Session(found, warn);
    expect(String(warn.mock.calls[0][0])).not.toContain('kept under');
    expect(String(warn.mock.calls[0][0])).toContain('could not be copied');
    session.win(1, roster);
    expect(String(warn.mock.calls.at(-1)?.[0])).toContain('Could not save progress');
  });

  it('does not claim a copy was kept when storage could not be read at all', () => {
    const warn = vi.fn();
    const found: FoundStore = {
      lasting: true,
      store: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {},
      },
    };
    new Session(found, warn);
    expect(String(warn.mock.calls[0][0])).not.toContain('kept under');
  });
});
