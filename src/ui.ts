import Phaser from 'phaser';
import { speaker as sharedSpeaker, type Speaker } from './speech';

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

/**
 * The press of a button: shrink and spring back. A tween remembers the size it started from, so a
 * second tap in the middle of a press starts again from full size; otherwise fast taps would leave
 * the button a little smaller each time.
 */
export function press(scene: Phaser.Scene, target: Phaser.GameObjects.Container, scale: number): void {
  scene.tweens.killTweensOf(target);
  target.setScale(1);
  scene.tweens.add({ targets: target, scale, duration: 70, yoyo: true });
}

const leaving = new WeakSet<Phaser.Scene>();

/**
 * Leave this scene for another. Only the first call counts until the scene has really shut down:
 * two taps in one frame (two fingers, or a tap racing a timer) would otherwise start two scenes.
 */
export function goTo(scene: Phaser.Scene, key: string, data?: object): void {
  if (leaving.has(scene)) return;
  leaving.add(scene);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => leaving.delete(scene));
  scene.scene.start(key, data);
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
    press(scene, container, 0.92);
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

export interface UnitButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  color: number;
  cost: number;
  /** Shown above the cost when the button is tall enough. */
  name: string;
  /** Creature art to show; when missing (or not loaded) `draw` is used instead. */
  texture?: string;
  draw?: (g: Phaser.GameObjects.Graphics, x: number, footY: number) => void;
  onTap: () => void;
}

/** The paint for each creature colour, used on buttons and next to health bars. */
export const COLOUR_PAINT: Record<string, number> = {
  fire: 0xe8663a,
  water: 0x3a8fe8,
  leaf: 0x3b9a4f,
  electric: 0xe0b020,
  rock: 0x8b7a66,
  wind: 0x7fb8c8,
  neutral: 0x6b7280,
};

/**
 * A unit button: the unit's picture on the left and its gold cost (with a coin) on the right.
 * Big buttons also show the unit's name.
 */
export function unitButton(scene: Phaser.Scene, o: UnitButtonOptions): BigButton {
  const { width, height } = o;
  const radius = Math.min(24, height / 3);
  const bg = scene.add.graphics();
  bg.fillStyle(0x1d2b3a, 0.35).fillRoundedRect(-width / 2 + 3, -height / 2 + 5, width, height, radius);
  bg.fillStyle(o.color, 1).fillRoundedRect(-width / 2, -height / 2, width, height, radius);
  bg.lineStyle(4, 0xffffff, 0.9).strokeRoundedRect(-width / 2, -height / 2, width, height, radius);
  const children: Phaser.GameObjects.GameObject[] = [bg];

  const artSize = height - 12;
  const artX = -width / 2 + 8 + artSize / 2;
  if (o.texture && scene.textures.exists(o.texture)) {
    children.push(scene.add.image(artX, 0, o.texture).setDisplaySize(artSize, artSize));
  } else if (o.draw) {
    // The stick drawings are about 70 tall; shrink them to fit a small button.
    const icon = scene.add.graphics().setPosition(artX, 0).setScale(Math.min(1, (height - 12) / 76));
    o.draw(icon, 0, 34);
    children.push(icon);
  }

  const big = height >= 100;
  const textLeft = artX + artSize / 2 + 6;
  const textMid = (textLeft + width / 2 - 6) / 2;
  const costSize = big ? 38 : 30;
  const costY = big ? 22 : 0;
  const coin = scene.add.graphics();
  const cost = scene.add.text(0, costY, String(o.cost), textStyle(costSize, '#ffe27a')).setOrigin(0, 0.5);
  const coinR = costSize * 0.36;
  const total = coinR * 2 + 6 + cost.width;
  const start = textMid - total / 2;
  coin.fillStyle(0xd99a00, 1).fillCircle(start + coinR, costY + 2, coinR);
  coin.fillStyle(0xffc83d, 1).fillCircle(start + coinR, costY, coinR);
  cost.setX(start + coinR * 2 + 6);
  children.push(coin, cost);
  // With many units the buttons get narrow: shrink the coin and cost to stay inside the button.
  const costRoom = width / 2 - 8 - textLeft;
  if (total > costRoom) {
    const fit = costRoom / total;
    cost.setScale(fit).setX(textMid - (total * fit) / 2 + (coinR * 2 + 6) * fit);
    coin.setPosition(textMid * (1 - fit), costY * (1 - fit)).setScale(fit);
  }
  if (big) {
    const name = scene.add.text(textMid, -26, o.name, textStyle(26)).setOrigin(0.5);
    const room = width / 2 - 6 - textLeft;
    if (name.width > room) name.setScale(room / name.width);
    children.push(name);
  }

  const container = scene.add.container(o.x, o.y, children);
  container.setSize(width, height);
  container.setInteractive({ useHandCursor: true });

  let enabled = true;
  container.on('pointerdown', () => {
    press(scene, container, 0.92);
    if (enabled) o.onTap();
  });

  return {
    container,
    setEnabled(value: boolean) {
      enabled = value;
      container.setAlpha(value ? 1 : 0.45);
    },
  };
}

/**
 * A 🔊 button that reads `getText()` aloud. Tapping it again while it is speaking stops the speech.
 * On a browser with no speech it draws nothing and returns null, and the game plays on without it.
 * Speech stops when the scene is left.
 */
export function speakerButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  getText: () => string,
  size = 72,
  speaker: Speaker = sharedSpeaker,
): Phaser.GameObjects.Container | null {
  if (!speaker.supported) return null;

  const bg = scene.add.graphics();
  const paint = (speaking: boolean) => {
    bg.clear();
    bg.fillStyle(0x1d2b3a, 0.35).fillRoundedRect(-size / 2 + 3, -size / 2 + 5, size, size, 18);
    bg.fillStyle(speaking ? 0xffc83d : 0x4fb3e8, 1).fillRoundedRect(-size / 2, -size / 2, size, size, 18);
    bg.lineStyle(4, 0xffffff, 0.9).strokeRoundedRect(-size / 2, -size / 2, size, size, 18);
  };
  paint(false);
  const icon = scene.add.text(0, 0, '🔊', { fontSize: `${Math.round(size * 0.5)}px` }).setOrigin(0.5);
  const container = scene.add.container(x, y, [bg, icon]);
  container.setSize(size, size);
  container.setInteractive({ useHandCursor: true });
  // On pointerup, not pointerdown: iOS only allows speech to start as a touch ends.
  container.on('pointerup', () => {
    press(scene, container, 0.9);
    speaker.toggle(getText());
  });

  // The button turns gold while a line is being spoken, so a second tap to stop makes sense.
  let shown = false;
  const watch = () => {
    if (speaker.speaking === shown) return;
    shown = speaker.speaking;
    paint(shown);
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, watch);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, watch);
    speaker.stop();
  });
  return container;
}
