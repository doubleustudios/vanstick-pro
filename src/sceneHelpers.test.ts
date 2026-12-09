import { describe, expect, it, vi } from 'vitest';
import { goTo, guardProcess, press } from './sceneHelpers';

/** A pretend Phaser scene: it records what was started and lets the test fire "shutdown". */
function fakeScene(start: (key: string, data?: object) => void = () => {}) {
  const started: [string, object | undefined][] = [];
  const onShutdown: (() => void)[] = [];
  return {
    started,
    shutDown: () => onShutdown.splice(0).forEach((fn) => fn()),
    events: { once: (_event: string, fn: () => void) => void onShutdown.push(fn) },
    scene: {
      start: (key: string, data?: object) => {
        start(key, data);
        started.push([key, data]);
      },
    },
  };
}

describe('leaving a scene', () => {
  it('starts the scene that was asked for, with its data', () => {
    const scene = fakeScene();
    goTo(scene, 'Battle', { level: 3 });
    expect(scene.started).toEqual([['Battle', { level: 3 }]]);
  });

  it('only the first of two calls counts, so two taps in one frame start one scene', () => {
    const scene = fakeScene();
    goTo(scene, 'Quiz');
    goTo(scene, 'Battle', { level: 12 });
    goTo(scene, 'Map');
    expect(scene.started).toEqual([['Quiz', undefined]]);
  });

  it('counts again once the scene has shut down, because the same scene object is used next time', () => {
    const scene = fakeScene();
    goTo(scene, 'Battle');
    scene.shutDown();
    goTo(scene, 'Map');
    expect(scene.started.map(([key]) => key)).toEqual(['Battle', 'Map']);
  });

  it('one scene leaving does not stop another', () => {
    const a = fakeScene();
    const b = fakeScene();
    goTo(a, 'Map');
    goTo(b, 'Quiz');
    expect(a.started).toHaveLength(1);
    expect(b.started).toHaveLength(1);
  });

  it('is not stuck if starting the scene fails', () => {
    let fail = true;
    const scene = fakeScene(() => {
      if (fail) throw new Error('no such scene');
    });
    expect(() => goTo(scene, 'Nowhere')).toThrow('no such scene');
    fail = false;
    goTo(scene, 'Map');
    expect(scene.started).toEqual([['Map', undefined]]);
  });
});

/** A pretend tween manager and button: tweens are recorded and can be told to stop. */
function fakeButton() {
  const tweens: { config: Record<string, unknown>; stopped: boolean }[] = [];
  const target = {
    scale: 1,
    setScale(value: number) {
      this.scale = value;
      return this;
    },
  };
  const scene = {
    tweens: {
      add: (config: Record<string, unknown>) => {
        const tween = { config, stopped: false, stop: () => void (tween.stopped = true) };
        tweens.push(tween);
        return tween;
      },
    },
  };
  return { scene, target, tweens };
}

describe('pressing a button', () => {
  it('shrinks it and springs back', () => {
    const b = fakeButton();
    press(b.scene, b.target, 0.92);
    expect(b.tweens).toHaveLength(1);
    expect(b.tweens[0].config).toMatchObject({ targets: b.target, scale: 0.92, yoyo: true });
  });

  it('a second tap mid-press stops the first press and starts again from full size', () => {
    const b = fakeButton();
    press(b.scene, b.target, 0.92);
    b.target.scale = 0.95; // half way through the first press
    press(b.scene, b.target, 0.92);
    expect(b.tweens[0].stopped).toBe(true);
    expect(b.target.scale).toBe(1);
    expect(b.tweens).toHaveLength(2);
    expect(b.tweens[1].stopped).toBe(false);
  });

  it('a press that has finished is not stopped again, and the size is left alone', () => {
    const b = fakeButton();
    press(b.scene, b.target, 0.92);
    (b.tweens[0].config.onComplete as () => void)();
    b.target.scale = 1.12; // another effect has since made the button bigger
    press(b.scene, b.target, 0.92);
    expect(b.tweens[0].stopped).toBe(false);
    expect(b.target.scale).toBe(1.12);
  });

  it('only ever stops its own press, never another tween on the button', () => {
    const b = fakeButton();
    const shake = b.scene.tweens.add({ targets: b.target, x: 12 });
    press(b.scene, b.target, 0.92);
    press(b.scene, b.target, 0.92);
    expect(shake.stopped).toBe(false);
  });

  it('keeps each button to itself', () => {
    const a = fakeButton();
    const b = fakeButton();
    press(a.scene, a.target, 0.92);
    press(b.scene, b.target, 0.92);
    expect(a.tweens[0].stopped).toBe(false);
  });
});

describe('a file the loader cannot use', () => {
  it('counts as failed instead of throwing, so the loader can finish', () => {
    const file = {
      onProcess: () => {
        throw new TypeError("Cannot read properties of undefined (reading 'hasAttribute')");
      },
      onProcessError: vi.fn(),
    };
    const warn = vi.fn();
    guardProcess(file, 'creatures/torch-guy.svg', warn);
    expect(() => file.onProcess()).not.toThrow();
    expect(file.onProcessError).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('creatures/torch-guy.svg');
  });

  it('leaves a good file alone', () => {
    const processed = vi.fn();
    const file = {
      state: 'loaded',
      onProcess(this: { state: string }) {
        processed(this.state);
      },
      onProcessError: vi.fn(),
    };
    const warn = vi.fn();
    guardProcess(file, 'creatures/torch-guy.svg', warn);
    file.onProcess();
    expect(processed).toHaveBeenCalledWith('loaded'); // still called on the file itself
    expect(file.onProcessError).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});
