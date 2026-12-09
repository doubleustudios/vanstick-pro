import Phaser from 'phaser';
import { buildRoster, type UnitDef } from '../logic/roster';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../logic/rules';
import { textStyle } from '../ui';

/** The VanMon creature that digs the gold. */
export const MINER_SPECIES = 'rock-man';

/** Creature art is drawn at this size once and scaled down on screen. */
const ART_SIZE = 160;

export function creatureTexture(speciesId: string): string {
  return `creature:${speciesId}`;
}

/** The creature units, as loaded when the game started. */
export function rosterOf(scene: Phaser.Scene): readonly UnitDef[] {
  return (scene.registry.get('roster') as UnitDef[] | undefined) ?? [];
}

interface SpeciesArt {
  id: string;
  image: string;
}

function speciesArt(creatures: unknown): SpeciesArt[] {
  const list = (creatures as { species?: unknown } | null | undefined)?.species;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (s): s is SpeciesArt => typeof s === 'object' && s !== null && typeof s.id === 'string' && typeof s.image === 'string',
  );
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

    // Only the art the game can show: the units, and the miner.
    const wanted = new Set([MINER_SPECIES, ...roster.map((u) => u.id)]);
    for (const s of speciesArt(creatures)) {
      if (!wanted.has(s.id)) continue;
      this.load.svg(creatureTexture(s.id), `creatures/${s.image}`, { width: ART_SIZE, height: ART_SIZE });
    }
    this.load.once(Phaser.Loader.Events.COMPLETE, () => this.scene.start('Battle'));
    this.load.start();
  }
}
