import { describe, expect, it } from 'vitest';
import { COLOURS, colourMultiplier, isColour, type Colour } from './colour';

describe('the colour rule', () => {
  it('fire beats leaf, leaf beats water, water beats fire: double one way, half the other', () => {
    expect(colourMultiplier('fire', 'leaf')).toBe(2);
    expect(colourMultiplier('fire', 'water')).toBe(0.5);
    expect(colourMultiplier('leaf', 'water')).toBe(2);
    expect(colourMultiplier('leaf', 'fire')).toBe(0.5);
    expect(colourMultiplier('water', 'fire')).toBe(2);
    expect(colourMultiplier('water', 'leaf')).toBe(0.5);
  });

  it('a colour deals normal damage to itself', () => {
    for (const c of COLOURS) expect(colourMultiplier(c, c)).toBe(1);
  });

  it('stick units are neutral: they deal and take normal damage against everyone', () => {
    for (const c of COLOURS) {
      expect(colourMultiplier('neutral', c)).toBe(1);
      expect(colourMultiplier(c, 'neutral')).toBe(1);
    }
    expect(colourMultiplier('neutral', 'neutral')).toBe(1);
  });

  it("matches VanMon's chart for its newer colours: each beats two and loses to two", () => {
    expect(colourMultiplier('fire', 'wind')).toBe(2);
    expect(colourMultiplier('water', 'rock')).toBe(2);
    expect(colourMultiplier('leaf', 'electric')).toBe(2);
    expect(colourMultiplier('electric', 'water')).toBe(2);
    expect(colourMultiplier('rock', 'fire')).toBe(2);
    expect(colourMultiplier('wind', 'leaf')).toBe(2);
    for (const a of COLOURS) {
      const others = COLOURS.filter((d) => d !== a);
      expect(others.filter((d) => colourMultiplier(a, d) === 2)).toHaveLength(2);
      expect(others.filter((d) => colourMultiplier(a, d) === 0.5)).toHaveLength(2);
    }
  });

  it('a double one way is always a half the other way', () => {
    for (const a of COLOURS) {
      for (const d of COLOURS) {
        if (colourMultiplier(a, d) === 2) expect(colourMultiplier(d, a)).toBe(0.5);
      }
    }
  });

  it('knows which words are colours', () => {
    const fire: Colour = 'fire';
    expect(isColour(fire)).toBe(true);
    expect(isColour('neutral')).toBe(false);
    expect(isColour('purple')).toBe(false);
    expect(isColour(undefined)).toBe(false);
  });
});
