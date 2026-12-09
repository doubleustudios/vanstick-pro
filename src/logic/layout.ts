/** A box given by its centre, the way Phaser places things. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Area {
  x: number; // left edge
  y: number; // top edge
  width: number;
  height: number;
}

const GAP = 8;
const MAX_WIDTH = 300;
const MAX_HEIGHT = 120;
/** More buttons than this and they go into two rows. */
const ONE_ROW_MAX = 6;

/**
 * Where the unit buttons go. A few buttons make one row of big ones; more than six make two rows
 * of smaller ones (the first row takes the extra button). Buttons fill from the left, top row first.
 */
export function layoutButtons(count: number, area: Area): Rect[] {
  if (count <= 0) return [];
  const rows = count > ONE_ROW_MAX ? 2 : 1;
  const perRow = Math.ceil(count / rows);
  const width = Math.min(MAX_WIDTH, (area.width - GAP * (perRow - 1)) / perRow);
  const height = Math.min(MAX_HEIGHT, (area.height - GAP * (rows - 1)) / rows);
  const blockHeight = rows * height + (rows - 1) * GAP;
  const top = area.y + (area.height - blockHeight) / 2;

  const rects: Rect[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const col = i % perRow;
    rects.push({
      x: area.x + col * (width + GAP) + width / 2,
      y: top + row * (height + GAP) + height / 2,
      width,
      height,
    });
  }
  return rects;
}
