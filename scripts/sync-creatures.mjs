// Copies VanMon's creature data and art into this game.
//
//   npm run sync-creatures                    clones fvangor4/vanmon and copies from it
//   npm run sync-creatures -- ../vanmon       copies from a VanMon checkout you already have
//
// creatures.json is copied byte for byte: VanMon owns it. What VanStick Pro adds to a creature
// (its role, cost and unlock level) lives in public/data/units.json, which this script never touches.

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const VANMON_REPO = 'https://github.com/fvangor4/vanmon.git';
/** A bare file name: letters, digits, dot, dash and underscore only, so it cannot leave the folder. */
const IMAGE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Copy creatures.json and the art of every species from a VanMon checkout (`source`) into this
 * game's folder (`dest`), and record which VanMon commit it came from.
 * Everything is read and checked first, so a problem with the source stops the sync before any
 * file is written.
 */
export function syncCreatures({ source, dest, commit }) {
  if (typeof commit !== 'string' || commit.trim() === '') {
    throw new Error('sync-creatures: the VanMon commit is missing');
  }
  const jsonPath = join(source, 'public/data/creatures.json');
  const raw = readFileSync(jsonPath);
  const data = JSON.parse(raw.toString('utf8'));
  if (!Array.isArray(data.species)) throw new Error(`sync-creatures: ${jsonPath} has no species list`);

  // Read every art file into memory now: a missing file, a folder or an unreadable file stops here.
  const art = new Map();
  for (const s of data.species) {
    if (typeof s?.image !== 'string' || !IMAGE_NAME.test(s.image)) {
      throw new Error(`sync-creatures: species ${String(s?.id)} has a bad image name: ${String(s?.image)}`);
    }
    if (art.has(s.image)) continue;
    try {
      art.set(s.image, readFileSync(join(source, 'public/creatures', s.image)));
    } catch (err) {
      throw new Error(
        `sync-creatures: cannot read VanMon's art file public/creatures/${s.image} for ${String(s.id)}: ${err.code ?? err}`,
      );
    }
  }

  mkdirSync(join(dest, 'public/data'), { recursive: true });
  mkdirSync(join(dest, 'public/creatures'), { recursive: true });
  writeFileSync(join(dest, 'public/data/creatures.json'), raw);
  const sorted = [...art.keys()].sort();
  for (const image of sorted) writeFileSync(join(dest, 'public/creatures', image), art.get(image));
  writeFileSync(
    join(dest, 'public/data/creatures.source.json'),
    `${JSON.stringify({ vanmon_commit: commit.trim() }, null, 2)}\n`,
  );
  return { species: data.species.length, images: sorted };
}

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

/**
 * The commit of the VanMon checkout at `source`. The recorded commit must describe the files that
 * are copied, so this refuses a folder that is not the top of its own git checkout, and a checkout
 * whose creature data or art differs from that commit (changed, new or ignored files).
 */
export function vanmonCommit(source) {
  let top;
  try {
    top = git(['rev-parse', '--show-toplevel'], source);
  } catch {
    throw new Error(`sync-creatures: ${source} is not a git checkout of VanMon`);
  }
  if (realpathSync(top) !== realpathSync(source)) {
    throw new Error(`sync-creatures: ${source} is not the top folder of a VanMon checkout`);
  }
  const changed = git(
    ['status', '--porcelain', '--untracked-files=all', '--ignored', '--', 'public/data/creatures.json', 'public/creatures'],
    source,
  );
  if (changed !== '') {
    throw new Error(`sync-creatures: commit VanMon's creature changes first. These are not in its last commit:\n${changed}`);
  }
  return git(['rev-parse', 'HEAD'], source);
}

function main() {
  const dest = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const given = process.argv[2];
  let source = given ? resolve(given) : undefined;
  let temp;
  try {
    if (!source) {
      temp = mkdtempSync(join(tmpdir(), 'vanmon-'));
      git(['clone', '--depth', '1', '--quiet', VANMON_REPO, temp]);
      source = temp;
    }
    const commit = vanmonCommit(source);
    const result = syncCreatures({ source, dest, commit });
    console.log(`Copied ${result.species} species and ${result.images.length} art files from VanMon ${commit}.`);
  } finally {
    if (temp) rmSync(temp, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
