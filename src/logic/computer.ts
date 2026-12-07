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
