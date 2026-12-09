import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
// @ts-expect-error plain .mjs script, no type declarations
import { syncCreatures, vanmonCommit } from './sync-creatures.mjs';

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

describe('the VanMon commit that gets recorded', () => {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();

  /** A pretend VanMon checkout with one commit. */
  function checkout(): string {
    const root = fakeVanmon(JSON_TEXT, { 'torch-guy.svg': '<svg/>', 'shiny-torch-guy.svg': '<svg/>' });
    git(root, 'init', '--quiet');
    git(root, 'add', '.');
    git(root, 'commit', '--quiet', '-m', 'creatures');
    return root;
  }

  it('is the head commit of a clean checkout', () => {
    const root = checkout();
    expect(vanmonCommit(root)).toBe(git(root, 'rev-parse', 'HEAD'));
    expect(vanmonCommit(root)).toMatch(/^[0-9a-f]{40}$/);
  });

  it('is refused when an art file was changed and not committed', () => {
    const root = checkout();
    writeFileSync(join(root, 'public/creatures/torch-guy.svg'), '<svg>new</svg>');
    expect(() => vanmonCommit(root)).toThrow(/torch-guy\.svg/);
  });

  it('is refused when creatures.json was changed and not committed', () => {
    const root = checkout();
    writeFileSync(join(root, 'public/data/creatures.json'), '{ "species": [] }');
    expect(() => vanmonCommit(root)).toThrow(/creatures\.json/);
  });

  it('is refused when there is new art that is not in the commit, even with untracked files hidden', () => {
    const root = checkout();
    git(root, 'config', 'status.showUntrackedFiles', 'no');
    writeFileSync(join(root, 'public/creatures/new-one.svg'), '<svg/>');
    expect(() => vanmonCommit(root)).toThrow(/new-one\.svg/);
  });

  it('is refused when there is ignored art', () => {
    const root = checkout();
    writeFileSync(join(root, '.gitignore'), 'public/creatures/secret.svg\n');
    git(root, 'add', '.gitignore');
    git(root, 'commit', '--quiet', '-m', 'ignore');
    writeFileSync(join(root, 'public/creatures/secret.svg'), '<svg/>');
    expect(() => vanmonCommit(root)).toThrow(/secret\.svg/);
  });

  it('does not mind other uncommitted work in the checkout', () => {
    const root = checkout();
    writeFileSync(join(root, 'notes.txt'), 'work in progress');
    expect(vanmonCommit(root)).toBe(git(root, 'rev-parse', 'HEAD'));
  });

  it('is refused for a folder inside another checkout, whose commit would be the wrong one', () => {
    const root = checkout();
    const inner = join(root, 'copy');
    mkdirSync(join(inner, 'public/data'), { recursive: true });
    expect(() => vanmonCommit(inner)).toThrow(/top folder/);
  });

  it('is refused for a folder that is not a git checkout', () => {
    // A temp folder is not inside any checkout.
    expect(() => vanmonCommit(fakeVanmon(JSON_TEXT, {}))).toThrow(/sync-creatures/);
  });
});
