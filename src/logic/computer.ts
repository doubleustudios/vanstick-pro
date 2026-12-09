/**
 * The computer's plan for this slice: send one Red stick fighter every interval.
 * Returns the new timer and how many fighters to send this step.
 */
export function stepComputer(
  msUntilNext: number,
  dtMs: number,
  intervalMs: number,
): { msUntilNext: number; spawn: number } {
  let left = msUntilNext - dtMs;
  let spawn = 0;
  while (left <= 0) {
    spawn += 1;
    left += intervalMs;
  }
  return { msUntilNext: left, spawn };
}

/** One line of a level's Red army: a unit ('stick-fighter' or a creature's species id) and how often it comes. */
export interface WaveEntry {
  unit: string;
  weight: number;
}

/**
 * Which unit the computer sends, for a roll in [0, 1): the weights are laid end to end and the
 * roll points at one. With nothing to pick from it sends a stick fighter.
 */
export function pickUnit(entries: readonly WaveEntry[], roll: number): string {
  const usable = entries.filter((e) => e.weight > 0);
  const total = usable.reduce((sum, e) => sum + e.weight, 0);
  if (total <= 0) return 'stick-fighter';
  let point = roll * total;
  for (const e of usable) {
    if (point < e.weight) return e.unit;
    point -= e.weight;
  }
  return usable[usable.length - 1].unit;
}
