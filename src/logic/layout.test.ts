import { describe, expect, it } from 'vitest';
import { layoutButtons, type Rect } from './layout';

const area = { x: 16, y: 584, width: 1248, height: 128 };

const left = (r: Rect) => r.x - r.width / 2;
const right = (r: Rect) => r.x + r.width / 2;
const top = (r: Rect) => r.y - r.height / 2;
const bottom = (r: Rect) => r.y + r.height / 2;

function overlaps(a: Rect, b: Rect): boolean {
  return left(a) < right(b) && left(b) < right(a) && top(a) < bottom(b) && top(b) < bottom(a);
}

describe('unit button layout', () => {
  it('gives nothing for no buttons', () => {
    expect(layoutButtons(0, area)).toEqual([]);
  });

  it('puts a few buttons in one row of big buttons, from the left', () => {
    const rects = layoutButtons(2, area);
    expect(rects).toHaveLength(2);
    expect(new Set(rects.map((r) => r.y)).size).toBe(1);
    expect(left(rects[0])).toBe(area.x);
    expect(rects[0].x).toBeLessThan(rects[1].x);
    for (const r of rects) {
      expect(r.height).toBeGreaterThanOrEqual(100);
      expect(r.width).toBeGreaterThanOrEqual(200);
      expect(r.width).toBeLessThanOrEqual(320);
    }
  });

  it('uses two rows once there are more than six buttons', () => {
    expect(new Set(layoutButtons(6, area).map((r) => r.y)).size).toBe(1);
    const rects = layoutButtons(7, area);
    expect(new Set(rects.map((r) => r.y)).size).toBe(2);
    expect(rects.filter((r) => r.y === rects[0].y)).toHaveLength(4); // the first row gets the extra one
  });

  it('keeps every button inside the area, apart from each other and big enough for a finger', () => {
    for (let n = 1; n <= 18; n++) {
      const rects = layoutButtons(n, area);
      expect(rects).toHaveLength(n);
      rects.forEach((r, i) => {
        expect(left(r)).toBeGreaterThanOrEqual(area.x);
        expect(right(r)).toBeLessThanOrEqual(area.x + area.width + 0.001);
        expect(top(r)).toBeGreaterThanOrEqual(area.y);
        expect(bottom(r)).toBeLessThanOrEqual(area.y + area.height + 0.001);
        expect(r.width).toBeGreaterThanOrEqual(100);
        expect(r.height).toBeGreaterThanOrEqual(56);
        for (const other of rects.slice(i + 1)) expect(overlaps(r, other)).toBe(false);
      });
    }
  });

  it('keeps the order: left to right, top row first', () => {
    const rects = layoutButtons(18, area);
    for (let i = 1; i < 9; i++) expect(rects[i].x).toBeGreaterThan(rects[i - 1].x);
    expect(rects[9].y).toBeGreaterThan(rects[8].y);
    expect(rects[9].x).toBe(rects[0].x);
  });
});
