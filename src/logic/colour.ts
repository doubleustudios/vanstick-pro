/**
 * The colour rule, the same chart VanMon uses (its src/logic/damage.ts): every colour beats two
 * colours and loses to two. Fire beats Leaf, Leaf beats Water, Water beats Fire.
 * A hit on a colour you beat does double damage; a hit on a colour that beats you does half.
 * Stick units have no colour ("neutral"): they deal and take normal damage against everyone.
 */

export const COLOURS = ['fire', 'water', 'leaf', 'electric', 'rock', 'wind'] as const;

export type Colour = (typeof COLOURS)[number];
export type UnitColour = Colour | 'neutral';

const BEATS: Record<Colour, readonly Colour[]> = {
  fire: ['leaf', 'wind'],
  water: ['fire', 'rock'],
  leaf: ['water', 'electric'],
  electric: ['water', 'wind'],
  rock: ['fire', 'electric'],
  wind: ['leaf', 'rock'],
};

export function isColour(value: unknown): value is Colour {
  return typeof value === 'string' && (COLOURS as readonly string[]).includes(value);
}

/** What an attacker's damage is multiplied by against this defender: 2, 1 or 0.5. */
export function colourMultiplier(attacker: UnitColour, defender: UnitColour): 2 | 1 | 0.5 {
  if (attacker === 'neutral' || defender === 'neutral') return 1;
  if (BEATS[attacker].includes(defender)) return 2;
  if (BEATS[defender].includes(attacker)) return 0.5;
  return 1;
}
