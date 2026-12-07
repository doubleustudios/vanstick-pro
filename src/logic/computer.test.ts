import { describe, expect, it } from 'vitest';
import { stepComputer } from './computer';

describe('the computer timer', () => {
  it('counts down without sending anyone', () => {
    expect(stepComputer(1000, 300, 5000)).toEqual({ msUntilNext: 700, spawn: 0 });
  });

  it('sends a fighter when the timer runs out and starts again', () => {
    expect(stepComputer(100, 300, 5000)).toEqual({ msUntilNext: 4800, spawn: 1 });
  });

  it('catches up if a long step covers more than one interval', () => {
    expect(stepComputer(100, 10200, 5000)).toEqual({ msUntilNext: 4900, spawn: 3 });
  });
});
