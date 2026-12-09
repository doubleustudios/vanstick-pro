/**
 * Shiny creatures, for fun: about 1 creature in 20 spawns as its shiny version, with shiny art and
 * a sparkle but exactly the same stats. VanMon has no "shiny" field: a shiny is simply another
 * species whose id is "shiny-<id>", so a creature has shiny art when that species exists.
 */

/** One spawn in this many is shiny. */
export const SHINY_ODDS = 20;

const PREFIX = 'shiny-';

export interface ShinyArt {
  /** The shiny species id, e.g. "shiny-torch-guy". */
  id: string;
  /** Its art file name inside public/creatures/. */
  image: string;
}

/** The creatures that have shiny art, from creatures.json: normal species id -> its shiny. */
export function shinyArt(creatures: unknown): Map<string, ShinyArt> {
  const list = (creatures as { species?: unknown } | null | undefined)?.species;
  const found = new Map<string, ShinyArt>();
  if (!Array.isArray(list)) return found;
  const ids = new Set(list.map((s) => (s as { id?: unknown } | null)?.id).filter((id) => typeof id === 'string'));
  for (const s of list) {
    if (typeof s !== 'object' || s === null) continue;
    const { id, image } = s as { id?: unknown; image?: unknown };
    if (typeof id !== 'string' || typeof image !== 'string' || !id.startsWith(PREFIX)) continue;
    const base = id.slice(PREFIX.length);
    if (ids.has(base)) found.set(base, { id, image });
  }
  return found;
}

/**
 * Whether a spawn is shiny, for a roll in [0, 1). A creature with no shiny art is never shiny.
 */
export function rollShiny(roll: number, hasShinyArt: boolean): boolean {
  return hasShinyArt && roll < 1 / SHINY_ODDS;
}
