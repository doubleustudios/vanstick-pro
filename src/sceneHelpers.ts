// Small helpers for the Phaser scenes that need no Phaser to test: each takes only the part of a
// scene it uses, so a test can hand it a stand-in.

interface LeavingScene {
  events: { once(event: string, fn: () => void): unknown };
  scene: { start(key: string, data?: object): unknown };
}

const leaving = new WeakSet<object>();

/**
 * Leave this scene for another. Only the first call counts until the scene has really shut down:
 * two taps in one frame (two fingers, or a tap racing a timer) would otherwise start two scenes.
 */
export function goTo(scene: LeavingScene, key: string, data?: object): void {
  if (leaving.has(scene)) return;
  leaving.add(scene);
  // Phaser uses the same scene object every time the scene starts, so it must be free to leave again.
  scene.events.once('shutdown', () => leaving.delete(scene));
  try {
    scene.scene.start(key, data);
  } catch (err) {
    leaving.delete(scene);
    throw err;
  }
}

interface PressTween {
  stop(): unknown;
}
interface PressScene<T> {
  tweens: { add(config: { targets: T; scale: number; duration: number; yoyo: boolean; onComplete: () => void }): PressTween };
}
interface Pressable {
  setScale(value: number): unknown;
}

const pressing = new WeakMap<object, PressTween>();

/**
 * The press of a button: shrink and spring back. A tween remembers the size it started from, so a
 * second tap in the middle of a press first stops that press and puts the button back to full
 * size. Otherwise fast taps would leave the button a little smaller each time. Only its own press
 * is stopped: any other tween on the button keeps running.
 */
export function press<T extends Pressable>(scene: PressScene<T>, target: T, scale: number): void {
  const running = pressing.get(target);
  if (running) {
    running.stop();
    target.setScale(1);
  }
  const tween = scene.tweens.add({
    targets: target,
    scale,
    duration: 70,
    yoyo: true,
    onComplete: () => {
      if (pressing.get(target) === tween) pressing.delete(target);
    },
  });
  pressing.set(target, tween);
}

interface ProcessedFile {
  onProcess(): void;
  onProcessError(): void;
}

/**
 * Make a loader file that throws while it is processed count as failed. Phaser's SVG loader throws
 * when what arrives is not an SVG (an empty file, or a web page sent in place of a missing file),
 * and a file that throws never leaves the loader, so the game would sit on "Loading..." for ever.
 */
export function guardProcess(file: ProcessedFile, what: string, warn: (message: string) => void = (m) => console.warn(m)): void {
  const process = file.onProcess.bind(file);
  file.onProcess = () => {
    try {
      process();
    } catch (err) {
      warn(`Could not use ${what}: ${String(err)}`);
      file.onProcessError();
    }
  };
}
