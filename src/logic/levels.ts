import type { WaveEntry } from './computer';
import type { UnitDef } from './roster';
import { BASE_MAX_HP, COMPUTER } from './rules';
import type { SaveFile } from './save';

/**
 * The campaign: what the computer sends in each level, and the rules for opening levels and
 * unlocking creatures. Which creature a level unlocks is not written here: it is the units.json
 * entry whose unlock_level is that level, so the roster stays the one place that says it.
 */

export type LevelKind = 'campaign' | 'boss' | 'bonus';

export interface LevelDef {
  number: number;
  kind: LevelKind;
  /** Time before Red's first unit, then between units. */
  firstWaveMs: number;
  intervalMs: number;
  redBaseHp: number;
  /** Red's army: each time the timer runs out, one of these comes, picked by weight. */
  red: WaveEntry[];
  /** A boss level: Red fields this one unit, once, this long into the battle. */
  boss?: { unit: string; atMs: number };
}

const STICK = 'stick-fighter';
const w = (unit: string, weight: number): WaveEntry => ({ unit, weight });

/**
 * Level 1 is stick fighters only. Levels 2, 3 and 4 teach the colour rule: Red sends mostly the
 * colour that the creature just unlocked beats (leaf for Torch Guy, fire for Puddlefin, water for
 * Sproutle). From level 5 the colours mix, the waves come faster and the Red base gets tougher.
 */
export const LEVELS: readonly LevelDef[] = [
  { number: 1, kind: 'campaign', firstWaveMs: COMPUTER.firstWaveMs, intervalMs: COMPUTER.intervalMs, redBaseHp: BASE_MAX_HP, red: [w(STICK, 1)] },
  {
    number: 2,
    kind: 'campaign',
    firstWaveMs: 9000,
    intervalMs: 11000,
    redBaseHp: 320,
    red: [w(STICK, 3), w('rollout', 3), w('leafbun', 2), w('sproutle', 2)],
  },
  {
    number: 3,
    kind: 'campaign',
    firstWaveMs: 9000,
    intervalMs: 11000,
    redBaseHp: 340,
    red: [w(STICK, 3), w('torch-guy', 3), w('shadehog', 2), w('toastle', 2)],
  },
  {
    number: 4,
    kind: 'campaign',
    firstWaveMs: 9000,
    intervalMs: 11000,
    redBaseHp: 360,
    red: [w(STICK, 3), w('accelerator', 3), w('puddlefin', 2), w('bubbloo', 2)],
  },
  {
    number: 5,
    kind: 'campaign',
    firstWaveMs: 8000,
    intervalMs: 10500,
    redBaseHp: 380,
    red: [w(STICK, 3), w('torch-guy', 2), w('rollout', 2), w('puddlefin', 2), w('sproutle', 1)],
  },
  {
    number: 6,
    kind: 'campaign',
    firstWaveMs: 8000,
    intervalMs: 10000,
    redBaseHp: 400,
    red: [w(STICK, 2), w('accelerator', 2), w('shadehog', 2), w('leafbun', 2), w('bubbloo', 1)],
  },
  {
    number: 7,
    kind: 'campaign',
    firstWaveMs: 8000,
    intervalMs: 9500,
    redBaseHp: 430,
    red: [w(STICK, 2), w('torch-guy', 2), w('rollout', 2), w('accelerator', 2), w('toastle', 1), w('sproutle', 1)],
  },
  {
    number: 8,
    kind: 'campaign',
    firstWaveMs: 7000,
    intervalMs: 9000,
    redBaseHp: 460,
    red: [w(STICK, 2), w('shadehog', 2), w('puddlefin', 2), w('leafbun', 2), w('bubbloo', 1), w('toastle', 1)],
  },
  {
    number: 9,
    kind: 'campaign',
    firstWaveMs: 7000,
    intervalMs: 8500,
    redBaseHp: 500,
    red: [w(STICK, 1), w('torch-guy', 2), w('accelerator', 2), w('rollout', 2), w('sproutle', 1), w('bubbloo', 1), w('toastle', 1)],
  },
  {
    number: 10,
    kind: 'campaign',
    firstWaveMs: 6000,
    intervalMs: 8000,
    redBaseHp: 550,
    red: [
      w(STICK, 1),
      w('torch-guy', 2),
      w('puddlefin', 2),
      w('sproutle', 1),
      w('bubbloo', 1),
      w('shadehog', 2),
      w('rollout', 2),
      w('accelerator', 2),
      w('toastle', 1),
      w('leafbun', 2),
    ],
  },
  // The boss: Super Shadehog marches out part-way through, with fire creatures around it.
  // Water beats fire, so Puddlefin, Bubbloo and Accelerator are the units to send.
  {
    number: 11,
    kind: 'boss',
    firstWaveMs: 6000,
    intervalMs: 8500,
    redBaseHp: 700,
    red: [w(STICK, 2), w('torch-guy', 2), w('shadehog', 2), w('toastle', 1), w('rollout', 1), w('accelerator', 1)],
    boss: { unit: 'super-shadehog', atMs: 40_000 },
  },
  // Bonus levels: all six open once the boss is beaten. Each sends the creature it gives.
  {
    number: 12,
    kind: 'bonus',
    firstWaveMs: 6000,
    intervalMs: 8000,
    redBaseHp: 600,
    red: [w(STICK, 1), w('emberpup', 3), w('torch-guy', 2), w('toastle', 1), w('leafbun', 2), w('rollout', 1)],
  },
  {
    number: 13,
    kind: 'bonus',
    firstWaveMs: 6000,
    intervalMs: 8000,
    redBaseHp: 600,
    red: [w(STICK, 1), w('zoomhog', 3), w('accelerator', 2), w('bubbloo', 1), w('puddlefin', 2), w('shadehog', 1)],
  },
  {
    number: 14,
    kind: 'bonus',
    firstWaveMs: 6000,
    intervalMs: 7500,
    redBaseHp: 650,
    red: [w(STICK, 1), w('twintail', 3), w('sproutle', 1), w('leafbun', 2), w('rollout', 2), w('puddlefin', 1)],
  },
  {
    number: 15,
    kind: 'bonus',
    firstWaveMs: 6000,
    intervalMs: 7500,
    redBaseHp: 650,
    red: [w(STICK, 1), w('xpeoon', 3), w('shadehog', 2), w('torch-guy', 2), w('toastle', 1), w('accelerator', 1)],
  },
  {
    number: 16,
    kind: 'bonus',
    firstWaveMs: 5000,
    intervalMs: 7000,
    redBaseHp: 700,
    red: [w(STICK, 1), w('zoomhog-exe', 3), w('zoomhog', 2), w('emberpup', 2), w('bubbloo', 1), w('leafbun', 1)],
  },
  {
    number: 17,
    kind: 'bonus',
    firstWaveMs: 5000,
    intervalMs: 7500,
    redBaseHp: 700,
    red: [w(STICK, 2), w('punchidna', 3), w('xpeoon', 2), w('twintail', 1), w('accelerator', 1), w('rollout', 1)],
  },
];

/** The boss level: winning it opens the bonus levels. */
const BOSS_LEVEL = 11;

export function levelByNumber(number: number): LevelDef | undefined {
  return LEVELS.find((l) => l.number === number);
}

/** The creature that winning this level unlocks, if any. */
export function unlockFor(level: number, roster: readonly UnitDef[]): UnitDef | undefined {
  return roster.find((u) => u.unlockLevel === level);
}

/**
 * Level 1 is always open. A campaign level and the boss open when the level before is won.
 * The six bonus levels all open together when the boss is beaten.
 */
export function isLevelOpen(save: SaveFile, level: number): boolean {
  const def = levelByNumber(level);
  if (!def) return false;
  if (def.kind === 'bonus') return save.levels_won.includes(BOSS_LEVEL);
  return level === 1 || save.levels_won.includes(level - 1);
}

/**
 * The progress after winning a level: the level is marked won (which opens the next one) and its
 * creature joins the unlocked list. A hero is the exception: beating the boss is saved, but
 * Super Shadehog only joins after the quiz (winQuiz). Winning a level again, or "winning" a level
 * that is not open, changes nothing. Returns a new save; the one passed in is not changed.
 */
export function winLevel(save: SaveFile, level: number, roster: readonly UnitDef[]): SaveFile {
  if (!isLevelOpen(save, level)) return save;
  const levels_won = save.levels_won.includes(level) ? save.levels_won : [...save.levels_won, level].sort((a, b) => a - b);
  const unit = unlockFor(level, roster);
  const unlocked =
    unit && unit.role !== 'hero' && !save.unlocked.includes(unit.id) ? [...save.unlocked, unit.id] : save.unlocked;
  if (levels_won === save.levels_won && unlocked === save.unlocked) return save;
  return { ...save, levels_won, unlocked };
}

/** The heroes whose boss level is won but who have not joined yet: they are waiting on the quiz. */
function heroesToWin(save: SaveFile, roster: readonly UnitDef[]): UnitDef[] {
  return roster.filter((u) => u.role === 'hero' && save.levels_won.includes(u.unlockLevel) && !save.unlocked.includes(u.id));
}

/** True when the boss is beaten and the quiz for Super Shadehog has not been passed yet. */
export function quizPending(save: SaveFile, roster: readonly UnitDef[]): boolean {
  return heroesToWin(save, roster).length > 0;
}

/**
 * True when the quiz is the next screen after winning this level: only right after the boss, and
 * only while the hero is still to be won. Any other win goes back to the map, even with the quiz
 * still open (the map's boss tile leads to it).
 */
export function quizAfterWin(save: SaveFile, level: number, roster: readonly UnitDef[]): boolean {
  return levelByNumber(level)?.kind === 'boss' && quizPending(save, roster);
}

/** The progress after passing the quiz: the hero joins the unlocked list. Before the boss is beaten it changes nothing. */
export function winQuiz(save: SaveFile, roster: readonly UnitDef[]): SaveFile {
  const heroes = heroesToWin(save, roster);
  if (heroes.length === 0) return save;
  return { ...save, unlocked: [...save.unlocked, ...heroes.map((u) => u.id)] };
}

/** The unit buttons: the miner, the stick fighter, then every unlocked creature in unlock order. */
export function buyableUnits(save: SaveFile, roster: readonly UnitDef[]): string[] {
  const creatures = roster
    .filter((u) => save.unlocked.includes(u.id))
    .sort((a, b) => a.unlockLevel - b.unlockLevel)
    .map((u) => u.id);
  return ['miner', 'stick-fighter', ...creatures];
}
