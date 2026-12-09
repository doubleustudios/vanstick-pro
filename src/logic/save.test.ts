import { describe, expect, it } from 'vitest';
import { BACKUP_KEY, SAVE_KEY, browserStore, loadSave, newSave, writeSave, type KeyValueStore, type SaveFile } from './save';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { items: Record<string, string> } {
  const items = { ...initial };
  return {
    items,
    getItem: (k) => (k in items ? items[k] : null),
    setItem: (k, v) => void (items[k] = v),
  };
}

const progress: SaveFile = { version: 1, levels_won: [1, 2], unlocked: ['torch-guy', 'puddlefin'] };

describe('the save file', () => {
  it('uses the keys from the Saved progress contract', () => {
    expect(SAVE_KEY).toBe('vanstick.save');
    expect(BACKUP_KEY).toBe('vanstick.save.backup');
  });

  it('starts a new game when there is no save, and leaves the store alone', () => {
    const store = memoryStore();
    expect(loadSave(store)).toEqual({ save: { version: 1, levels_won: [], unlocked: [] } });
    expect(store.items).toEqual({});
    expect(newSave()).toEqual({ version: 1, levels_won: [], unlocked: [] });
  });

  it('keeps every level won and creature unlocked across a save and a load', () => {
    const store = memoryStore();
    expect(writeSave(store, progress)).toBe(true);
    expect(loadSave(store)).toEqual({ save: progress });
  });

  it('writes exactly the contract shape under vanstick.save', () => {
    const store = memoryStore();
    writeSave(store, progress);
    expect(Object.keys(store.items)).toEqual(['vanstick.save']);
    expect(JSON.parse(store.items['vanstick.save'])).toEqual({
      version: 1,
      levels_won: [1, 2],
      unlocked: ['torch-guy', 'puddlefin'],
    });
  });

  it('tidies repeats and order, both when writing and when reading', () => {
    const store = memoryStore();
    writeSave(store, { version: 1, levels_won: [3, 1, 3, 2], unlocked: ['a', 'b', 'a'] });
    expect(JSON.parse(store.items[SAVE_KEY])).toEqual({ version: 1, levels_won: [1, 2, 3], unlocked: ['a', 'b'] });

    const messy = memoryStore({ [SAVE_KEY]: '{"version":1,"levels_won":[2,1,2],"unlocked":["b","b","a"]}' });
    expect(loadSave(messy).save).toEqual({ version: 1, levels_won: [1, 2], unlocked: ['b', 'a'] });
  });
});

describe('a save that cannot be read', () => {
  const bad: Record<string, string> = {
    'not JSON': '{"version":1,"levels_won":[1',
    'not an object': '[1,2,3]',
    'a bare word': '"hello"',
    'no version': '{"levels_won":[1],"unlocked":[]}',
    'a newer version': '{"version":2,"levels_won":[1],"unlocked":[]}',
    'levels_won missing': '{"version":1,"unlocked":[]}',
    'levels_won not a list': '{"version":1,"levels_won":"1,2","unlocked":[]}',
    'a level that is not a number': '{"version":1,"levels_won":[1,"two"],"unlocked":[]}',
    'a level that does not exist': '{"version":1,"levels_won":[1,99],"unlocked":[]}',
    'half a level': '{"version":1,"levels_won":[1.5],"unlocked":[]}',
    'level zero': '{"version":1,"levels_won":[0],"unlocked":[]}',
    'a level below zero': '{"version":1,"levels_won":[-3],"unlocked":[]}',
    'the word null': 'null',
    'unlocked missing': '{"version":1,"levels_won":[1]}',
    'an unlocked entry that is not a name': '{"version":1,"levels_won":[1],"unlocked":[7]}',
    'empty text': '',
  };

  for (const [what, raw] of Object.entries(bad)) {
    it(`starts a new game and keeps the bad save under the backup key: ${what}`, () => {
      const store = memoryStore({ [SAVE_KEY]: raw });
      const result = loadSave(store);
      expect(result.save).toEqual(newSave());
      expect(result.problem).toBeTruthy();
      expect(store.items[BACKUP_KEY]).toBe(raw);
      expect(store.items[SAVE_KEY]).toBe(raw); // kept, not deleted, until the next save
    });
  }

  it('keeps the last unreadable save in the backup', () => {
    const store = memoryStore({ [SAVE_KEY]: 'first bad save' });
    loadSave(store);
    store.items[SAVE_KEY] = 'second bad save';
    loadSave(store);
    expect(store.items[BACKUP_KEY]).toBe('second bad save');
  });

  it('does not touch the backup when the save is fine', () => {
    const store = memoryStore({ [BACKUP_KEY]: 'an old bad save' });
    writeSave(store, progress);
    expect(loadSave(store).save).toEqual(progress);
    expect(store.items[BACKUP_KEY]).toBe('an old bad save');
  });

  it('the game can save again after a bad save, and the backup stays', () => {
    const store = memoryStore({ [SAVE_KEY]: 'garbage' });
    const { save } = loadSave(store);
    expect(writeSave(store, { ...save, levels_won: [1], unlocked: ['torch-guy'] })).toBe(true);
    expect(loadSave(store).save.levels_won).toEqual([1]);
    expect(store.items[BACKUP_KEY]).toBe('garbage');
  });
});

describe('storage that does not work', () => {
  const broken: KeyValueStore = {
    getItem: () => {
      throw new Error('storage is blocked');
    },
    setItem: () => {
      throw new Error('storage is full');
    },
  };

  it('starts a new game when reading throws', () => {
    const result = loadSave(broken);
    expect(result.save).toEqual(newSave());
    expect(result.problem).toContain('storage is blocked');
  });

  it('reports a failed write instead of throwing', () => {
    expect(writeSave(broken, progress)).toBe(false);
  });

  it('still starts a new game when the backup cannot be written, and says the copy was not kept', () => {
    const store: KeyValueStore = { getItem: () => 'garbage', setItem: broken.setItem };
    const result = loadSave(store);
    expect(result.save).toEqual(newSave());
    expect(result.problem).toBeDefined();
    expect(result.backedUp).toBe(false);
  });

  it('says the copy was kept when the backup was written', () => {
    const result = loadSave(memoryStore({ [SAVE_KEY]: 'garbage' }));
    expect(result.backedUp).toBe(true);
    // a readable save and a missing save have nothing to back up
    expect(loadSave(memoryStore()).backedUp).toBeUndefined();
  });

  it('plays from memory when the browser has no usable localStorage, and says progress will not last', () => {
    const found = browserStore(() => {
      throw new Error('SecurityError');
    });
    expect(found.lasting).toBe(false);
    expect(writeSave(found.store, progress)).toBe(true);
    expect(loadSave(found.store).save).toEqual(progress);
    const none = browserStore(() => undefined);
    expect(none.lasting).toBe(false);
    expect(writeSave(none.store, progress)).toBe(true);
  });

  it('uses the browser storage it is given', () => {
    const real = memoryStore();
    const found = browserStore(() => real);
    expect(found.lasting).toBe(true);
    writeSave(found.store, progress);
    expect(real.items[SAVE_KEY]).toBeDefined();
  });
});
