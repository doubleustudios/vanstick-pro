import { isColour, type Colour } from './colour';
import { LAST_LEVEL, ROLES, type FighterStats, type Role, UNIT_COST } from './rules';

/**
 * The roster joins two files:
 *  - public/data/creatures.json, copied unchanged from VanMon (name, colour, art, base stats)
 *  - public/data/units.json, VanStick Pro's own (role, gold cost, unlock level)
 * A creature drawn for VanMon becomes a unit by syncing it and adding one units.json entry.
 */

export interface BaseStats {
  hp: number;
  attack: number;
  defense: number;
}

export interface UnitDef {
  /** The VanMon species id, e.g. "torch-guy". */
  id: string;
  name: string;
  colour: Colour;
  /** Art file name inside public/creatures/. */
  image: string;
  role: Role;
  cost: number;
  /** Winning this level unlocks the unit. */
  unlockLevel: number;
  stats: FighterStats;
}

export type Warn = (message: string) => void;

/** A creature's fighting numbers in a role. Whole numbers, never below 1. */
export function statsFor(base: BaseStats, role: Role): FighterStats {
  const r = ROLES[role];
  return {
    maxHp: Math.max(1, Math.round((base.hp + base.defense) * r.hpFactor)),
    attack: Math.max(1, Math.round(base.attack * r.attackFactor)),
    range: r.range,
    speed: r.speed,
    attackCooldownMs: r.attackCooldownMs,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRole(value: unknown): value is Role {
  return typeof value === 'string' && Object.hasOwn(ROLES, value);
}

function positive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function readBaseStats(value: unknown): BaseStats | undefined {
  if (!isRecord(value)) return undefined;
  const { hp, attack, defense } = value;
  return positive(hp) && positive(attack) && positive(defense) ? { hp, attack, defense } : undefined;
}

/**
 * Build the list of creature units. Anything in units.json that cannot become a unit (a species
 * that is not in creatures.json, an unknown role, a bad cost) is left out with a warning, so one
 * bad line never stops the battle from loading.
 */
export function buildRoster(creatures: unknown, units: unknown, warn: Warn = (m) => console.warn(m)): UnitDef[] {
  const species = isRecord(creatures) ? creatures.species : undefined;
  if (!Array.isArray(species)) {
    warn('creatures.json has no species list, so there are no creature units');
    return [];
  }
  const entries = isRecord(units) ? units.units : undefined;
  if (!Array.isArray(entries)) {
    warn('units.json has no units list, so there are no creature units');
    return [];
  }

  const byId = new Map<string, Record<string, unknown>>();
  for (const s of species) {
    if (isRecord(s) && typeof s.id === 'string') byId.set(s.id, s);
  }

  const roster: UnitDef[] = [];
  const used = new Set<string>();
  for (const entry of entries) {
    if (!isRecord(entry) || typeof entry.species !== 'string') {
      warn(`units.json: left out an entry with no species: ${JSON.stringify(entry)}`);
      continue;
    }
    const id = entry.species;
    const left = (why: string) => warn(`units.json: left out "${id}": ${why}`);
    const s = byId.get(id);
    if (!s) {
      left('creatures.json has no species with that id');
      continue;
    }
    if (used.has(id)) {
      left('it is listed twice');
      continue;
    }
    if (Object.hasOwn(UNIT_COST, id)) {
      left('that id is taken by the miner and the stick fighter');
      continue;
    }
    if (!isRole(entry.role)) {
      left(`unknown role ${JSON.stringify(entry.role)}`);
      continue;
    }
    if (!positive(entry.cost)) {
      left(`cost must be a number above 0, got ${JSON.stringify(entry.cost)}`);
      continue;
    }
    const level = entry.unlock_level;
    if (typeof level !== 'number' || !Number.isInteger(level) || level < 1 || level > LAST_LEVEL) {
      left(`unlock_level must be a whole number from 1 to ${LAST_LEVEL}, got ${JSON.stringify(level)}`);
      continue;
    }
    // A level gives one creature, so a second unit for the same level could never be won.
    const sameLevel = roster.find((u) => u.unlockLevel === level);
    if (sameLevel) {
      left(`level ${level} already unlocks "${sameLevel.id}"`);
      continue;
    }
    const base = readBaseStats(s.baseStats);
    if (!isColour(s.type) || typeof s.name !== 'string' || typeof s.image !== 'string' || !base) {
      left('its creatures.json entry is missing a name, a known colour, an image or base stats');
      continue;
    }
    used.add(id);
    roster.push({
      id,
      name: s.name,
      colour: s.type,
      image: s.image,
      role: entry.role,
      cost: entry.cost,
      unlockLevel: level,
      stats: statsFor(base, entry.role),
    });
  }
  return roster;
}

export interface SpeciesArt {
  id: string;
  /** The art file name inside public/creatures/. */
  image: string;
}

/** Every species in creatures.json that names an art file. Anything else in the list is skipped. */
export function speciesArt(creatures: unknown): SpeciesArt[] {
  const list = isRecord(creatures) ? creatures.species : undefined;
  if (!Array.isArray(list)) return [];
  return list
    .filter((s): s is Record<string, unknown> => isRecord(s))
    .flatMap((s) => (typeof s.id === 'string' && typeof s.image === 'string' ? [{ id: s.id, image: s.image }] : []));
}
