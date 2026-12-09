import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error plain .mjs script, no type declarations
import { syncCreatures } from './sync-creatures.mjs';

const made: string[] = [];

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'vanstick-sync-'));
  made.push(dir);
  return dir;
}

/** A pretend VanMon checkout with the given creatures.json text and art files. */
function fakeVanmon(json: string, art: Record<string, string>): string {
  const root = tempDir();
  mkdirSync(join(root, 'public/data'), { recursive: true });
  mkdirSync(join(root, 'public/creatures'), { recursive: true });
  writeFileSync(join(root, 'public/data/creatures.json'), json);
  for (const [name, svg] of Object.entries(art)) writeFileSync(join(root, 'public/creatures', name), svg);
  return root;
}

// Odd spacing on purpose: the copy must be byte for byte, not re-serialised.
const JSON_TEXT = `{
  "moves": [],
  "species": [
    { "id": "torch-guy",   "image": "torch-guy.svg" },
    { "id": "shiny-torch-guy", "image": "shiny-torch-guy.svg" }
  ]
}
`;

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('syncCreatures', () => {
  it('copies creatures.json unchanged, the art of every species, and records the commit', () => {
    const source = fakeVanmon(JSON_TEXT, {
      'torch-guy.svg': '<svg>torch</svg>',
      'shiny-torch-guy.svg': '<svg>shiny</svg>',
      'unused.svg': '<svg>unused</svg>',
    });
    const dest = tempDir();

    const result = syncCreatures({ source, dest, commit: 'abc1234' });

    expect(readFileSync(join(dest, 'public/data/creatures.json'), 'utf8')).toBe(JSON_TEXT);
    expect(readFileSync(join(dest, 'public/creatures/torch-guy.svg'), 'utf8')).toBe('<svg>torch</svg>');
    expect(readFileSync(join(dest, 'public/creatures/shiny-torch-guy.svg'), 'utf8')).toBe('<svg>shiny</svg>');
    expect(existsSync(join(dest, 'public/creatures/unused.svg'))).toBe(false);
    expect(JSON.parse(readFileSync(join(dest, 'public/data/creatures.source.json'), 'utf8'))).toEqual({
      vanmon_commit: 'abc1234',
    });
    expect(result).toEqual({ species: 2, images: ['shiny-torch-guy.svg', 'torch-guy.svg'] });
  });

  it('stops before writing anything when a species has no art file', () => {
    const source = fakeVanmon(JSON_TEXT, { 'torch-guy.svg': '<svg>torch</svg>' });
    const dest = tempDir();

    expect(() => syncCreatures({ source, dest, commit: 'abc1234' })).toThrow(/shiny-torch-guy\.svg/);
    expect(existsSync(join(dest, 'public'))).toBe(false);
  });

  it('refuses an image name that points outside the creatures folder', () => {
    const source = fakeVanmon('{ "moves": [], "species": [{ "id": "x", "image": "../../secret.svg" }] }', {});
    const dest = tempDir();

    expect(() => syncCreatures({ source, dest, commit: 'abc1234' })).toThrow(/image/);
    expect(existsSync(join(dest, 'public'))).toBe(false);
  });

  it('refuses to record an empty commit', () => {
    const source = fakeVanmon(JSON_TEXT, { 'torch-guy.svg': 'a', 'shiny-torch-guy.svg': 'b' });
    expect(() => syncCreatures({ source, dest: tempDir(), commit: '' })).toThrow(/commit/);
  });
});

describe('syncCreatures writes nothing when the source is not right', () => {
  const untouched = (dest: string) => {
    expect(existsSync(join(dest, 'public/data/creatures.json'))).toBe(false);
    expect(existsSync(join(dest, 'public/data/creatures.source.json'))).toBe(false);
    expect(existsSync(join(dest, 'public/creatures'))).toBe(false);
  };

  it('creatures.json has no species list', () => {
    const source = fakeVanmon('{ "moves": [] }', {});
    const dest = tempDir();
    expect(() => syncCreatures({ source, dest, commit: 'abc123' })).toThrow(/species/);
    untouched(dest);
  });

  it('an art file is a folder, not a file', () => {
    const source = fakeVanmon(JSON_TEXT, { 'torch-guy.svg': '<svg/>' });
    mkdirSync(join(source, 'public/creatures/shiny-torch-guy.svg'));
    const dest = tempDir();
    expect(() => syncCreatures({ source, dest, commit: 'abc123' })).toThrow(/shiny-torch-guy/);
    untouched(dest);
  });
});
