import { quizAfterWin, quizPending, winLevel, winQuiz } from './logic/levels';
import type { UnitDef } from './logic/roster';
import { browserStore, loadSave, writeSave, type KeyValueStore, type SaveFile } from './logic/save';

/**
 * The progress of the child playing on this device. It is read once when the game starts and
 * written every time it changes, so closing the game never loses a win.
 */
class Session {
  private readonly store: KeyValueStore = browserStore();
  save: SaveFile;

  constructor() {
    const loaded = loadSave(this.store);
    if (loaded.problem) console.warn(`Starting a new game: ${loaded.problem}. The old save is kept under vanstick.save.backup.`);
    this.save = loaded.save;
  }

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
    if (!writeSave(this.store, this.save)) console.warn('Could not save progress on this device.');
  }
}

export const session = new Session();
