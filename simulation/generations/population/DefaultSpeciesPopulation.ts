import WorldGenerations from "../WorldGenerations";
import Genome from "../../creature/brain/Genome";
import Creature from "../../creature/Creature";
import AsexualZonePopulation from "./AsexualZonePopulation";
import { countsByWeight, interleave } from "./shares";

/** The share of a species: its `share` if it is a number of at least 0, otherwise 1 */
export function speciesShare(species: { share?: unknown }): number {
  const share = species.share;
  return typeof share === "number" && Number.isFinite(share) && share >= 0 ? share : 1;
}

/** How many of `total` creatures of generation 1 each species gets, in proportion to its share */
export function creaturesBySpecies(species: readonly { share?: unknown }[], total: number): number[] {
  return countsByWeight(species.map(speciesShare), total);
}

/**
 * Like AsexualZonePopulation, but generation 1 is made of the genomes in
 * constants.POPULATION_DEFAULT_SPECIES, in proportion to the share of each one (1 if it has none).
 * The species are spread evenly in creation order, so they mix in the spawn areas: with equal
 * shares the i-th creature gets species i mod n. They are copied without mutation.
 * With an empty list, generation 1 has random genomes.
 */
export default class DefaultSpeciesPopulation extends AsexualZonePopulation {
  name = "DefaultSpeciesPopulation";

  /** the species of each creature of generation 1, computed when it is populated */
  private order: number[] = [];

  populate(generations: WorldGenerations, parents?: Creature[]): void {
    if (generations.isFirstGeneration) {
      const species = generations.worldController.simData.constants.POPULATION_DEFAULT_SPECIES ?? [];
      this.order = interleave(creaturesBySpecies(species, generations.initialPopulation));
    }
    super.populate(generations, parents);
  }

  protected firstGenerationGenome(generations: WorldGenerations, index: number): Genome | undefined {
    const species = generations.worldController.simData.constants.POPULATION_DEFAULT_SPECIES ?? [];
    if (species.length === 0) {
      if (index === 0) console.warn("DefaultSpeciesPopulation: POPULATION_DEFAULT_SPECIES is empty, generation 1 has random genomes");
      return undefined;
    }
    return new Genome(species[this.order[index] ?? index % species.length].genome.slice());
  }
}
