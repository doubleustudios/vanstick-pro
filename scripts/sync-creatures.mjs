// Copies VanMon's creature data and art into this game.
//
//   npm run sync-creatures                    clones fvangor4/vanmon and copies from it
//   npm run sync-creatures -- ../vanmon       copies from a VanMon checkout you already have
//
// creatures.json is copied byte for byte: VanMon owns it. What VanStick Pro adds to a creature
// (its role, cost and unlock level) lives in public/data/units.json, which this script never touches.

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const VANMON_REPO = 'https://github.com/fvangor4/vanmon.git';
/** A bare file name: letters, digits, dot, dash and underscore only, so it cannot leave the folder. */
const IMAGE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * Copy creatures.json and the art of every species from a VanMon checkout (`source`) into this
 * game's folder (`dest`), and record which VanMon commit it came from.
 * Everything is checked first, so a problem stops the sync before any file is written.
 */
export function syncCreatures({ source, dest, commit }) {
  if (typeof commit !== 'string' || commit.trim() === '') {
    throw new Error('sync-creatures: the VanMon commit is missing');
  }
  const jsonPath = join(source, 'public/data/creatures.json');
  const raw = readFileSync(jsonPath);
  const data = JSON.parse(raw.toString('utf8'));
  if (!Array.isArray(data.species)) throw new Error(`sync-creatures: ${jsonPath} has no species list`);

  const images = new Set();
  for (const s of data.species) {
    if (typeof s.image !== 'string' || !IMAGE_NAME.test(s.image)) {
      throw new Error(`sync-creatures: species ${String(s.id)} has a bad image name: ${String(s.image)}`);
    }
    if (!existsSync(join(source, 'public/creatures', s.image))) {
      throw new Error(`sync-creatures: VanMon has no art file public/creatures/${s.image} for ${String(s.id)}`);
    }
    images.add(s.image);
  }

  mkdirSync(join(dest, 'public/data'), { recursive: true });
  mkdirSync(join(dest, 'public/creatures'), { recursive: true });
  writeFileSync(join(dest, 'public/data/creatures.json'), raw);
  const sorted = [...images].sort();
  for (const image of sorted) {
    copyFileSync(join(source, 'public/creatures', image), join(dest, 'public/creatures', image));
  }
  writeFileSync(
    join(dest, 'public/data/creatures.source.json'),
    `${JSON.stringify({ vanmon_commit: commit.trim() }, null, 2)}\n`,
  );
  return { species: data.species.length, images: sorted };
}

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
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
    const commit = git(['rev-parse', 'HEAD'], source);
    const result = syncCreatures({ source, dest, commit });
    console.log(`Copied ${result.species} species and ${result.images.length} art files from VanMon ${commit}.`);
  } finally {
    if (temp) rmSync(temp, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
