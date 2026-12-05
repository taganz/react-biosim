import type { ActionName } from "./brain/CreatureActions";
import type { ConnectionType } from "./brain/Connection";
import { NeuronType } from "./brain/Neuron";

/*
The genus of a creature, worked out from its genome at birth, and the trophic level it belongs to.
Plain functions with no engine imports, so that any code, without a world, can use them.

- The kind comes from the actions the brain is connected to: Attack makes an animal, otherwise
  Photosynthesis makes a plant, otherwise the creature is unknown.
- An animal is large when its BirthMass gene gives a factor of at least ANIMAL_LARGE_BIRTH_FACTOR,
  small otherwise (always small without the BirthMass action).
- An animal is mobile when its brain is connected to a movement action, still otherwise.

The trophic level (plant, small animal, large animal) decides who eats whom: see DIET.
*/

/** what the sensor and action tables are compatible with: plants or animals of any size */
export type GenusKind = "plant" | "animal";

export type Genus =
  | "plant"
  | "unknown"
  | "animal_small_still"
  | "animal_small_mobile"
  | "animal_large_still"
  | "animal_large_mobile";

export type TrophicLevel = "plant" | "animal_small" | "animal_large" | "unknown";
/** the trophic levels with settings of their own: every one but unknown */
export type KnownTrophicLevel = Exclude<TrophicLevel, "unknown">;

export const GENERA: readonly Genus[] = [
  "plant", "animal_small_still", "animal_small_mobile", "animal_large_still", "animal_large_mobile", "unknown",
];
export const TROPHIC_LEVELS: readonly KnownTrophicLevel[] = ["plant", "animal_small", "animal_large"];

/** ANIMAL_LARGE_BIRTH_FACTOR of files saved without it */
export const ANIMAL_LARGE_BIRTH_FACTOR_DEFAULT = 2;

/** the trophic levels each level eats. Plants and unknown creatures never eat */
export const DIET: Record<TrophicLevel, readonly TrophicLevel[]> = {
  plant: [],
  unknown: [],
  animal_small: ["plant", "unknown"],
  animal_large: ["animal_small"],
};

/** the actions that move a creature */
export const MOVEMENT_ACTIONS: readonly ActionName[] = [
  "MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward", "MoveToPrey", "FleeOrChase",
];

export function trophicLevel(genus: Genus): TrophicLevel {
  switch (genus) {
    case "animal_small_still":
    case "animal_small_mobile":
      return "animal_small";
    case "animal_large_still":
    case "animal_large_mobile":
      return "animal_large";
    default:
      return genus;
  }
}

export const isAnimal = (genus: Genus) => genus.startsWith("animal_");
export const isMobile = (genus: Genus) => genus.endsWith("_mobile");
export const isLarge = (genus: Genus) => genus.startsWith("animal_large");

// DIET as a lookup, since the prey searches ask it for every creature they meet
const EATS = Object.fromEntries(Object.entries(DIET).map(([eater, diet]) =>
  [eater, Object.fromEntries(diet.map((prey) => [prey, true]))])) as Record<TrophicLevel, Partial<Record<TrophicLevel, true>>>;

/** whether a creature of this level can eat one of that level (masses aside) */
export const eats = (eater: TrophicLevel, prey: TrophicLevel) => EATS[eater][prey] === true;
/** whether this level eats anything */
export const eatsAnything = (level: TrophicLevel) => DIET[level].length > 0;
/** whether some level eats this one */
export const hasPredators = (level: TrophicLevel) => Object.values(DIET).some((diet) => diet.includes(level));

/** the BirthMass factor from which an animal is large; files saved without it take 2 */
export function largeBirthFactor(data: { ANIMAL_LARGE_BIRTH_FACTOR?: number }): number {
  const value = data.ANIMAL_LARGE_BIRTH_FACTOR;
  return typeof value === "number" && Number.isFinite(value) ? value : ANIMAL_LARGE_BIRTH_FACTOR_DEFAULT;
}

/**
 * The genus of a brain.
 * @param connections the final connections of the brain
 * @param enabledActions the enabled actions, which the action ids of the connections index
 * @param mainKindOf the kind an action gives (mainGenus in the action table), null for none
 * @param birthMassFactor the factor of its BirthMass gene (1 without one)
 */
export function genusOfBrain(connections: readonly ConnectionType[], enabledActions: readonly ActionName[],
    mainKindOf: (actionId: number) => GenusKind | null, birthMassFactor: number,
    data: { ANIMAL_LARGE_BIRTH_FACTOR?: number }): Genus {
  let animal = false;
  let plant = false;
  let mobile = false;
  for (const connection of connections) {
    if (connection.sinkType !== NeuronType.ACTION) continue;
    const kind = mainKindOf(connection.sinkId);
    if (kind === "animal") animal = true;
    else if (kind === "plant") plant = true;
    if (MOVEMENT_ACTIONS.includes(enabledActions[connection.sinkId])) mobile = true;
  }
  if (!animal) return plant ? "plant" : "unknown";
  const size = birthMassFactor >= largeBirthFactor(data) ? "large" : "small";
  return `animal_${size}_${mobile ? "mobile" : "still"}`;
}

/** the kind of creature that a trophic level is built from: its main action */
export const kindOfLevel = (level: KnownTrophicLevel): GenusKind => level === "plant" ? "plant" : "animal";
