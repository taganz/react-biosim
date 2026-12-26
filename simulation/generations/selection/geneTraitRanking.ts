import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import { CONSTANTS_DEFAULT } from "../../constantsDefault";
import { TraitName } from "../../creature/brain/buildNetwork";
import { SelectionRanking, valueRanking } from "./SelectionRanking";

export type GeneTraitOrder = "highest" | "lowest";

/** What each trait gene gives the creature, the value Gene Trait ranks it by */
export const GENE_TRAITS: Record<TraitName, (creature: Creature) => number> = {
  Stamina: (creature) => creature.brain.stamina,
  BirthMass: (creature) => creature.massAtBirth,
  DetectRadius: (creature) => creature.brain.detectRadius,
  OscillatorPeriod: (creature) => creature.brain.oscillatorPeriod,
};

/** The trait and the order chosen in the constants; files without them take the defaults */
export function geneTraitSettings(constants: { SELECTION_GENE_TRAIT?: string, SELECTION_GENE_TRAIT_ORDER?: string } | undefined):
    { trait: TraitName, order: GeneTraitOrder } {
  const trait = constants?.SELECTION_GENE_TRAIT ?? "";
  const order = constants?.SELECTION_GENE_TRAIT_ORDER;
  return {
    trait: trait in GENE_TRAITS ? trait as TraitName : CONSTANTS_DEFAULT.SELECTION_GENE_TRAIT,
    order: order === "highest" || order === "lowest" ? order : CONSTANTS_DEFAULT.SELECTION_GENE_TRAIT_ORDER,
  };
}

const names = { name: "GeneTraitRanking", label: "Gene Trait" };

// the ranking by the trait and the order of the constants, which can change during a run
function current(generations: WorldGenerations): SelectionRanking {
  const { trait, order } = geneTraitSettings(generations.worldController.simData.constants);
  return valueRanking({ ...names, value: GENE_TRAITS[trait], lowest: order === "lowest" });
}

/**
 * The creatures with the highest (or lowest) value of a trait gene go first: SELECTION_GENE_TRAIT (Stamina,
 * BirthMass, DetectRadius or OscillatorPeriod) and SELECTION_GENE_TRAIT_ORDER. Without the trait's action
 * every creature has the same value, so the survivors are picked at random
 */
export const geneTraitRanking: SelectionRanking = {
  ...names,
  rank: (candidates, generations) => current(generations).rank!(candidates, generations),
  fitness: (survivors, generations) => current(generations).fitness!(survivors, generations),
};
