import Phaser from 'phaser';

export const BLUE = 0x2f6fe0;
export const RED = 0xe0392f;
export const GOLD = 0xffc83d;
export const INK = 0x1d2b3a;

export interface StickPose {
  /** Walking phase in radians; legs swing with it. */
  walk: number;
  moving: boolean;
  /** 0..1 arm swing while hitting. */
  swing: number;
  facing: 1 | -1;
}

/** Draw a stick person standing on (x, footY). Returns the hand position for a tool. */
export function drawStick(
  g: Phaser.GameObjects.Graphics,
  x: number,
  footY: number,
  color: number,
  pose: StickPose,
): { handX: number; handY: number; headY: number } {
  const hipY = footY - 28;
  const neckY = footY - 56;
  const headY = footY - 68;
  const legSwing = pose.moving ? Math.sin(pose.walk) * 12 : 4;

  g.lineStyle(5, color, 1);
  // legs
  g.lineBetween(x, hipY, x + legSwing, footY);
  g.lineBetween(x, hipY, x - legSwing, footY);
  // body
  g.lineBetween(x, hipY, x, neckY);
  // back arm
  g.lineBetween(x, neckY + 6, x - pose.facing * 12, neckY + 24);
  // front arm (swings forward when hitting)
  const angle = -0.4 + pose.swing * 1.6;
  const handX = x + pose.facing * Math.cos(angle) * 20;
  const handY = neckY + 6 + Math.sin(angle) * 20;
  g.lineBetween(x, neckY + 6, handX, handY);
  // head
  g.fillStyle(0xffffff, 1).fillCircle(x, headY, 11);
  g.lineStyle(4, color, 1).strokeCircle(x, headY, 11);
  g.fillStyle(INK, 1).fillCircle(x + pose.facing * 4, headY - 2, 2.2);
  return { handX, handY, headY };
}

export function drawHealthBar(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  fraction: number,
  color: number,
): void {
  const f = Phaser.Math.Clamp(fraction, 0, 1);
  g.fillStyle(INK, 0.7).fillRoundedRect(x - width / 2 - 2, y - 2, width + 4, height + 4, 4);
  g.fillStyle(0xffffff, 0.9).fillRect(x - width / 2, y, width, height);
  g.fillStyle(color, 1).fillRect(x - width / 2, y, width * f, height);
}

export function drawCoin(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number): void {
  g.fillStyle(0xd99a00, 1).fillCircle(x, y + 2, r);
  g.fillStyle(GOLD, 1).fillCircle(x, y, r);
  g.lineStyle(Math.max(2, r / 5), 0xfff1b8, 1).strokeCircle(x, y, r * 0.6);
}

/** A little castle with a flag in its team colour. */
export function drawBase(g: Phaser.GameObjects.Graphics, x: number, groundY: number, color: number, facing: 1 | -1): void {
  const w = 110;
  const h = 150;
  const left = x - w / 2;
  const top = groundY - h;
  g.fillStyle(0x6b7280, 1).fillRect(left, top, w, h);
  // battlements
  g.fillStyle(0x6b7280, 1);
  for (let i = 0; i < 4; i++) g.fillRect(left + i * 30, top - 18, 20, 18);
  // team stripe and door
  g.fillStyle(color, 1).fillRect(left, top + 30, w, 22);
  g.fillStyle(INK, 1).fillRoundedRect(x - 20, groundY - 60, 40, 60, { tl: 20, tr: 20, bl: 0, br: 0 });
  g.lineStyle(4, INK, 1).strokeRect(left, top, w, h);
  // flag pole and flag
  g.lineStyle(4, INK, 1).lineBetween(x, top - 18, x, top - 80);
  g.fillStyle(color, 1).fillTriangle(x, top - 80, x, top - 52, x + facing * 44, top - 66);
}

/** Blue's gold mine: a rocky mound with gold nuggets. */
export function drawMine(g: Phaser.GameObjects.Graphics, x: number, groundY: number): void {
  g.fillStyle(0x8b6b4a, 1).fillEllipse(x, groundY, 150, 110);
  g.fillStyle(0x6e5238, 1).fillEllipse(x + 20, groundY + 5, 90, 70);
  g.fillStyle(INK, 1).fillEllipse(x, groundY - 8, 46, 40);
  const nuggets: Array<[number, number, number]> = [
    [-45, -22, 9],
    [38, -30, 8],
    [-20, -44, 7],
    [52, -8, 7],
    [-58, -4, 6],
  ];
  for (const [dx, dy, r] of nuggets) drawCoin(g, x + dx, groundY + dy, r);
}
