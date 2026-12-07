import Phaser from 'phaser';

export const FONT = '"Trebuchet MS", "Arial Rounded MT Bold", Arial, sans-serif';

export function textStyle(size: number, color = '#ffffff'): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT,
    fontSize: `${size}px`,
    fontStyle: 'bold',
    color,
    stroke: '#1d2b3a',
    strokeThickness: Math.max(4, Math.round(size / 8)),
    resolution: Math.min(2, window.devicePixelRatio || 1),
  };
}

export interface BigButton {
  container: Phaser.GameObjects.Container;
  setEnabled(enabled: boolean): void;
}

/** A large, rounded, finger-sized button. onTap fires on touch or click. */
export function bigButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  color: number,
  onTap: () => void,
  draw?: (g: Phaser.GameObjects.Graphics) => void,
): BigButton {
  const bg = scene.add.graphics();
  bg.fillStyle(0x1d2b3a, 0.35).fillRoundedRect(-width / 2 + 4, -height / 2 + 6, width, height, 24);
  bg.fillStyle(color, 1).fillRoundedRect(-width / 2, -height / 2, width, height, 24);
  bg.lineStyle(5, 0xffffff, 0.9).strokeRoundedRect(-width / 2, -height / 2, width, height, 24);

  const children: Phaser.GameObjects.GameObject[] = [bg];
  if (draw) {
    const icon = scene.add.graphics();
    draw(icon);
    children.push(icon);
  }
  const text = scene.add.text(draw ? 30 : 0, 0, label, textStyle(Math.round(height * 0.3))).setOrigin(0.5);
  children.push(text);

  const container = scene.add.container(x, y, children);
  container.setSize(width, height);
  container.setInteractive({ useHandCursor: true });

  let enabled = true;
  container.on('pointerdown', () => {
    scene.tweens.add({ targets: container, scale: 0.92, duration: 70, yoyo: true });
    if (enabled) onTap();
  });

  return {
    container,
    setEnabled(value: boolean) {
      enabled = value;
      container.setAlpha(value ? 1 : 0.45);
    },
  };
}
