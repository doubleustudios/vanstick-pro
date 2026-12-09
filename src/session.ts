import { quizAfterWin, quizPending, winLevel, winQuiz } from './logic/levels';
import type { UnitDef } from './logic/roster';
import { BACKUP_KEY, browserStore, loadSave, writeSave, type FoundStore, type KeyValueStore, type SaveFile } from './logic/save';

/**
 * The progress of the child playing on this device. It is read once when the game starts and
 * written every time it changes, so closing the game never loses a win.
 */
export class Session {
  private readonly store: KeyValueStore;
  save: SaveFile;

  constructor(found: FoundStore = browserStore(), warn: (message: string) => void = (m) => console.warn(m)) {
    this.store = found.store;
    this.warn = warn;
    if (!found.lasting) warn('This browser will not store anything, so progress is lost when the page closes.');
    const loaded = loadSave(this.store);
    if (loaded.problem) {
      const kept =
        loaded.backedUp === true
          ? `The old save is kept under ${BACKUP_KEY}.`
          : loaded.backedUp === false
            ? 'The old save could not be copied, and the next win replaces it.'
            : 'Nothing could be read, so nothing was copied.';
      warn(`Starting a new game: ${loaded.problem}. ${kept}`);
    }
    this.save = loaded.save;
  }

  private readonly warn: (message: string) => void;

  /** Record a won level. Returns the creature this win unlocked, if it unlocked one just now. */
  win(level: number, roster: readonly UnitDef[]): UnitDef | undefined {
    const before = this.save;
    this.save = winLevel(before, level, roster);
    if (this.save === before) return undefined;
    this.write();
    const newId = this.save.unlocked.find((id) => !before.unlocked.includes(id));
    return roster.find((u) => u.id === newId);
  }

  /** True when the boss is beaten and the quiz for the hero is still to be passed. */
  quizPending(roster: readonly UnitDef[]): boolean {
    return quizPending(this.save, roster);
  }

  /** True when the quiz is the next screen after winning this level. */
  quizAfterWin(level: number, roster: readonly UnitDef[]): boolean {
    return quizAfterWin(this.save, level, roster);
  }

  /** Record a passed quiz: the hero joins the unit buttons. */
  passQuiz(roster: readonly UnitDef[]): void {
    const before = this.save;
    this.save = winQuiz(before, roster);
    if (this.save !== before) this.write();
  }

  private write(): void {
    if (!writeSave(this.store, this.save)) this.warn('Could not save progress on this device.');
  }
}

export const session = new Session();
