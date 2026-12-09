import { LAST_LEVEL } from './rules';

/**
 * Saved progress: what the game keeps on each iPad between plays.
 *
 *   localStorage "vanstick.save"         { version: 1, levels_won: [level numbers], unlocked: [species ids] }
 *   localStorage "vanstick.save.backup"  the last save that could not be read, kept instead of deleted
 *
 * Nothing here throws: a save that cannot be read, or storage that does not work, starts a new game.
 */

export const SAVE_KEY = 'vanstick.save';
export const BACKUP_KEY = 'vanstick.save.backup';
export const SAVE_VERSION = 1;

export interface SaveFile {
  version: 1;
  /** The levels that have been won, smallest first. */
  levels_won: number[];
  /** The species ids of the creatures the player can buy. */
  unlocked: string[];
}

/** The part of localStorage the save uses, so tests can pass a pretend one. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LoadResult {
  save: SaveFile;
  /** Why a new game was started although something was stored. Absent when all is well. */
  problem?: string;
  /**
   * Set when the stored save could not be read: true when its text was copied to the backup key,
   * false when that copy could not be written either (it will be gone after the next win).
   */
  backedUp?: boolean;
}

export function newSave(): SaveFile {
  return { version: SAVE_VERSION, levels_won: [], unlocked: [] };
}

/** The same progress with repeats removed and the levels in order. */
function tidy(save: SaveFile): SaveFile {
  return {
    version: SAVE_VERSION,
    levels_won: [...new Set(save.levels_won)].sort((a, b) => a - b),
    unlocked: [...new Set(save.unlocked)],
  };
}

/** The save in `raw`, or a sentence saying why it cannot be read. */
function parse(raw: string): SaveFile | string {
  let file: unknown;
  try {
    file = JSON.parse(raw);
  } catch {
    return 'the save is not valid JSON';
  }
  if (typeof file !== 'object' || file === null || Array.isArray(file)) return 'the save is not an object';
  const { version, levels_won, unlocked } = file as Record<string, unknown>;
  if (version !== SAVE_VERSION) return `the save has version ${JSON.stringify(version)}, not ${SAVE_VERSION}`;
  if (!Array.isArray(levels_won)) return 'the save has no levels_won list';
  if (!levels_won.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= LAST_LEVEL)) {
    return `levels_won must hold whole level numbers from 1 to ${LAST_LEVEL}`;
  }
  if (!Array.isArray(unlocked)) return 'the save has no unlocked list';
  if (!unlocked.every((id) => typeof id === 'string')) return 'unlocked must hold species ids';
  return tidy({ version: SAVE_VERSION, levels_won, unlocked });
}

/**
 * Read the saved progress. With no save, a new game. With a save that cannot be read, a new game
 * too, and the unreadable text is copied to the backup key so a grown-up can still recover it.
 */
export function loadSave(store: KeyValueStore): LoadResult {
  let raw: string | null;
  try {
    raw = store.getItem(SAVE_KEY);
  } catch (err) {
    return { save: newSave(), problem: `could not read storage: ${String(err)}` };
  }
  if (raw === null) return { save: newSave() };

  const parsed = parse(raw);
  if (typeof parsed !== 'string') return { save: parsed };
  let backedUp = true;
  try {
    store.setItem(BACKUP_KEY, raw);
  } catch {
    // Storage is full or blocked: nowhere to keep it. The game still starts, and says so.
    backedUp = false;
  }
  return { save: newSave(), problem: parsed, backedUp };
}

/** Write the progress. False when the device would not store it (the game carries on). */
export function writeSave(store: KeyValueStore, save: SaveFile): boolean {
  try {
    store.setItem(SAVE_KEY, JSON.stringify(tidy(save)));
    return true;
  } catch {
    return false;
  }
}

export interface FoundStore {
  store: KeyValueStore;
  /** False when the store only lasts until the page closes, so progress will not be kept. */
  lasting: boolean;
}

/**
 * The browser's localStorage, or a store that only lasts until the page closes when the browser
 * will not give one (private browsing, blocked storage): the game plays, progress is not kept,
 * and `lasting` says so.
 */
export function browserStore(find: () => KeyValueStore | undefined | null = () => globalThis.localStorage): FoundStore {
  try {
    const store = find();
    if (store) return { store, lasting: true };
  } catch {
    // fall through to memory
  }
  const items = new Map<string, string>();
  return {
    store: {
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => void items.set(key, value),
    },
    lasting: false,
  };
}
