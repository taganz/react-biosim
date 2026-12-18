import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";
import { shuffle } from "../../helpers/random";
import { CONSTANTS_DEFAULT } from "../../constantsDefault";
import { TraitName } from "../../creature/brain/buildNetwork";

export type GeneTraitOrder = "highest" | "lowest";

/** What each trait gene gives the creature, the value Gene Trait ranks it by */
export const GENE_TRAITS: Record<TraitName, { label: string, unit: string, value: (creature: Creature) => number }> = {
  Stamina: { label: "Stamina", unit: "", value: (creature) => creature.brain.stamina },
  BirthMass: { label: "Mass at birth", unit: "", value: (creature) => creature.massAtBirth },
  DetectRadius: { label: "Detect radius", unit: "cells", value: (creature) => creature.brain.detectRadius },
  OscillatorPeriod: { label: "Oscillator period", unit: "steps", value: (creature) => creature.brain.oscillatorPeriod },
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

/**
 * The living creatures with the highest (or lowest) value of a trait gene survive, as many as
 * SELECTION_TOP_SURVIVORS of all creatures, at least one. The trait is SELECTION_GENE_TRAIT (Stamina,
 * BirthMass, DetectRadius or OscillatorPeriod) and the order SELECTION_GENE_TRAIT_ORDER. Without the
 * trait's action every creature has the same value, so the survivors are picked at random
 */
export default class GeneTraitSelection implements SelectionMethod {
  name = "GeneTraitSelection";
  prettyName = "Gene Trait";
  isContinuous = false;
  shouldResetLastCreatureIdCreatedEveryGeneration = true;
  // the trait of the last selection; the labels follow it
  private trait: TraitName | null = null;

  get fitnessValueName(): string {
    if (!this.trait) return "Gene trait";
    const { label, unit } = GENE_TRAITS[this.trait];
    return unit ? `${label} (${unit})` : label;
  }

  get controlBarFitness(): { label: string, unit?: string } {
    if (!this.trait) return { label: "Gene trait" };
    const { label, unit } = GENE_TRAITS[this.trait];
    return { label, unit };
  }

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    const constants = generations.worldController.simData.constants;
    const { trait, order } = geneTraitSettings(constants);
    this.trait = trait;
    const topPercentSelected = constants.SELECTION_TOP_SURVIVORS;
    const all = generations.selectableCreatures;
    // a creature killed in the last step can still be in the list
    const living = all.filter((creature) => creature.isAlive);
    if (living.length === 0) return {survivors: [], fitnessMaxValue: 0};

    const valueOf = GENE_TRAITS[trait].value;
    const values = new Map(living.map((creature) => [creature, valueOf(creature)]));
    const sign = order === "highest" ? 1 : -1;
    // shuffled first so that ties, such as every creature without the trait's gene, are broken at
    // random and not by list order; the sort is stable
    const sorted = shuffle(living).sort((a, b) => sign * (values.get(b)! - values.get(a)!));
    // at least one survivor, or a small population would die out
    const top = Math.max(1, Math.floor(all.length * topPercentSelected));

    return {survivors: sorted.slice(0, top), fitnessMaxValue: values.get(sorted[0])!};
  }
}
