import { describe, expect, it } from 'vitest';
import { pickUnit, stepComputer } from './computer';
import { nextRandom } from './rng';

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

describe('picking which unit to send', () => {
  const mix = [
    { unit: 'stick-fighter', weight: 1 },
    { unit: 'sproutle', weight: 3 },
  ];

  it('picks by weight: a roll is a point along the weights laid end to end', () => {
    expect(pickUnit(mix, 0)).toBe('stick-fighter');
    expect(pickUnit(mix, 0.24)).toBe('stick-fighter');
    expect(pickUnit(mix, 0.25)).toBe('sproutle');
    expect(pickUnit(mix, 0.999)).toBe('sproutle');
  });

  it('sends a stick fighter when there is nothing to pick from', () => {
    expect(pickUnit([], 0.5)).toBe('stick-fighter');
    expect(pickUnit([{ unit: 'sproutle', weight: 0 }], 0.5)).toBe('stick-fighter');
  });

  it('copes with a roll at or past the end', () => {
    expect(pickUnit(mix, 1)).toBe('sproutle');
  });
});

describe('the seeded random numbers', () => {
  it('give the same numbers for the same seed, and different ones for another seed', () => {
    const a = nextRandom(42);
    expect(nextRandom(42)).toEqual(a);
    expect(nextRandom(43).value).not.toBe(a.value);
    expect(nextRandom(a.seed).value).not.toBe(a.value);
  });

  it('stay in [0, 1) and spread evenly', () => {
    let seed = 7;
    let sum = 0;
    let low = 0;
    for (let i = 0; i < 2000; i++) {
      const r = nextRandom(seed);
      seed = r.seed;
      expect(r.value).toBeGreaterThanOrEqual(0);
      expect(r.value).toBeLessThan(1);
      sum += r.value;
      if (r.value < 0.05) low++;
    }
    expect(sum / 2000).toBeGreaterThan(0.45);
    expect(sum / 2000).toBeLessThan(0.55);
    expect(low).toBeGreaterThan(60); // about 1 in 20 of 2000 is 100
    expect(low).toBeLessThan(140);
  });
});
