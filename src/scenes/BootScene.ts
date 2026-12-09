import Phaser from 'phaser';
import { MINER_SPECIES } from '../logic/gold';
import { buildRoster, speciesArt, type UnitDef } from '../logic/roster';
import { shinyArt } from '../logic/shiny';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../logic/rules';
import { textStyle } from '../ui';

export { MINER_SPECIES };

/** Creature art is drawn at this size once and scaled down on screen. */
const ART_SIZE = 160;

export function creatureTexture(speciesId: string): string {
  return `creature:${speciesId}`;
}

/** The texture of a creature's shiny version (only loaded for creatures that have shiny art). */
export function shinyTexture(speciesId: string): string {
  return creatureTexture(`shiny-${speciesId}`);
}

/** The species ids that have shiny art, as loaded when the game started. */
export function shiniesOf(scene: Phaser.Scene): readonly string[] {
  return (scene.registry.get('shinies') as string[] | undefined) ?? [];
}

/** The creature units, as loaded when the game started. */
export function rosterOf(scene: Phaser.Scene): readonly UnitDef[] {
  return (scene.registry.get('roster') as UnitDef[] | undefined) ?? [];
}

/**
 * Queue one creature's art. Phaser's SVG loader throws when a file that arrives is not an SVG
 * (an empty file, or a web page sent in place of a missing file), and a file that throws never
 * leaves the loader, so the game would sit on "Loading..." for ever. Here such a file counts as
 * failed: that creature has no art, and the game starts.
 */
function loadArt(scene: Phaser.Scene, key: string, url: string): void {
  const queued = new Set(scene.load.list.entries);
  scene.load.svg(key, url, { width: ART_SIZE, height: ART_SIZE });
  for (const file of scene.load.list.entries) {
    if (queued.has(file)) continue;
    const process = file.onProcess.bind(file);
    file.onProcess = () => {
      try {
        process();
      } catch (err) {
        console.warn(`Could not use ${url} as art for ${key}: ${String(err)}`);
        file.onProcessError();
      }
    };
  }
}

/**
 * Loads the creature data and art, then starts the game. Nothing here can stop the game from
 * starting: a file that fails to load only means fewer creatures (or stick miners).
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.add.text(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 'Loading...', textStyle(48)).setOrigin(0.5);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      console.warn(`Could not load ${file.key} (${String(file.url)})`);
    });
    // Relative paths, so the game works from any folder it is served from.
    this.load.json('creatures', 'data/creatures.json');
    this.load.json('units', 'data/units.json');
  }

  create(): void {
    const creatures: unknown = this.cache.json.get('creatures');
    const roster = buildRoster(creatures, this.cache.json.get('units'));
    this.registry.set('roster', roster);

    // Only the art the game can show: the units and the miner, and their shiny versions.
    const wanted = new Set([MINER_SPECIES, ...roster.map((u) => u.id)]);
    const shinies = [...shinyArt(creatures)].filter(([base]) => wanted.has(base));
    this.registry.set('shinies', shinies.map(([base]) => base));
    for (const [, shiny] of shinies) wanted.add(shiny.id);
    for (const s of speciesArt(creatures)) {
      if (!wanted.has(s.id)) continue;
      loadArt(this, creatureTexture(s.id), `creatures/${s.image}`);
    }
    this.load.once(Phaser.Loader.Events.COMPLETE, () => this.scene.start('Map'));
    this.load.start();
  }
}
