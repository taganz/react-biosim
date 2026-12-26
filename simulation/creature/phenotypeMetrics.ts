import type Creature from "./Creature";
import CreatureBrain from "./brain/CreatureBrain";
import type { SimulationData } from "../SimulationData";
import { isAnimal } from "./genus";

/*
What the "fitness" phenotype mode shows: the trophic level gives the hue of a creature and one of
these metrics its shade, from pale (low) to intense (high).

- Rates (food, children) are counters divided by the age, so that the colour does not just tell who is
  older. They have no natural maximum: PhenotypeScale keeps the record of each trophic level.
- Traits (stamina, birth mass, detect radius) come from the genes and have a fixed range.
*/

export type PhenotypeMetric = "food" | "children" | "stamina" | "birthMass" | "detectRadius";
export type TraitMetric = Exclude<PhenotypeMetric, "food" | "children">;

export const PHENOTYPE_METRICS: readonly PhenotypeMetric[] = ["food", "children", "stamina", "birthMass", "detectRadius"];
export const PHENOTYPE_METRIC_DEFAULT: PhenotypeMetric = "food";

/** the metric with this name; files without one, or with an unknown one, take the default */
export function phenotypeMetricOf(name: string | undefined): PhenotypeMetric {
  return PHENOTYPE_METRICS.find((metric) => metric === name) ?? PHENOTYPE_METRIC_DEFAULT;
}

/** a rate counts at least this many steps, so that one early bite is not a record */
export const METRIC_MIN_AGE = 20;

export function isTraitMetric(metric: PhenotypeMetric): metric is TraitMetric {
  return metric !== "food" && metric !== "children";
}

// the mass each trophic level gets from its own source. An animal adds up all its prey: a small
// one also eats unknown creatures, which are counted with the animals
function foodGained(creature: Creature): number {
  return isAnimal(creature._genus)
    ? creature.waterFromPlants + creature.waterFromAnimals
    : creature.waterFromPhotosynthesis;
}

/** food or children per step of life */
export function metricRate(creature: Creature, metric: "food" | "children"): number {
  const count = metric === "food" ? foodGained(creature) : creature.childrenCount;
  return count / Math.max(METRIC_MIN_AGE, creature._age);
}

/** the lowest and highest value a trait can have with these settings (birth mass: the factor of its gene) */
export function traitRange(metric: TraitMetric, simData: SimulationData): [number, number] {
  switch (metric) {
    case "stamina":
      return [0, 1];
    case "birthMass": {
      const range = CreatureBrain.birthMassRange(simData.worldControllerData);
      return [1 / range, range];
    }
    case "detectRadius":
      return [1, CreatureBrain.maxDetectRadius(simData.constants.DETECT_RADIUS)];
  }
}

/** where the trait of a creature is in its range, 0-1; the middle when the settings leave no range */
export function traitPosition(creature: Creature, metric: TraitMetric): number {
  const [min, max] = traitRange(metric, creature.generations.worldController.simData);
  if (max <= min) return 0.5;
  switch (metric) {
    case "stamina":
      return creature.brain.stamina;
    case "birthMass":
      // the gene multiplies or divides, so the middle of the scale is a factor of 1
      return Math.log(creature.brain.birthMassFactor / min) / Math.log(max / min);
    case "detectRadius":
      return (creature.brain.detectRadius - min) / (max - min);
  }
}
