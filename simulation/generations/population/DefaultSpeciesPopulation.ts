import WorldGenerations from "../WorldGenerations";
import Genome from "../../creature/brain/Genome";
import Creature from "../../creature/Creature";
import AsexualZonePopulation from "./AsexualZonePopulation";
import { countsByWeight, interleave } from "./shares";
import { isGeneration1, scenarioSpecies, speciesLocks, speciesMutates } from "./fixedSpecies";
import type { GeneLocks } from "../../creature/brain/geneLocks";
import { speciesZone } from "./spawnZones";

export { fixedCreaturesBySpecies, isFixed, isGeneration1, speciesFixed, speciesLocks, speciesMutates } from "./fixedSpecies";

/** The share of a species: its `share` if it is a number of at least 0, otherwise 1 */
export function speciesShare(species: { share?: unknown }): number {
  const share = species.share;
  return typeof share === "number" && Number.isFinite(share) && share >= 0 ? share : 1;
}

/**
 * How many of `total` creatures of generation 1 each species gets, in proportion to its share. Species
 * not marked for generation 1 get none; if every marked one has share 0, they count as equal.
 */
export function creaturesBySpecies(species: readonly { share?: unknown; generation1?: unknown }[], total: number): number[] {
  const marked = species.map((entry, index) => ({ entry, index })).filter(({ entry }) => isGeneration1(entry));
  const counts = species.map(() => 0);
  countsByWeight(marked.map(({ entry }) => speciesShare(entry)), total)
    .forEach((count, i) => { counts[marked[i].index] = count; });
  return counts;
}

/**
 * Like AsexualZonePopulation, but generation 1 is made of the genomes in
 * constants.POPULATION_DEFAULT_SPECIES marked for generation 1, in proportion to the share of each one
 * (1 if it has none). The species are spread evenly in creation order, so they mix in the spawn areas:
 * with equal shares the i-th creature gets species i mod n. They are copied without mutation. A species
 * marked not to mutate (mutates: false) gives creatures whose descendants never mutate either. A species
 * with a zone (its `zone`, a zone number of the map) is born in that spawn zone; the rest, in any.
 * Without any marked species, generation 1 has random genomes. The fixed copies (fixedSpecies.ts) are
 * added by WorldGenerations, as with every strategy: this one fills the rest.
 */
export default class DefaultSpeciesPopulation extends AsexualZonePopulation {
  name = "DefaultSpeciesPopulation";

  /** the species of each creature of generation 1, computed when it is populated */
  private order: number[] = [];

  populate(generations: WorldGenerations, parents?: Creature[]): void {
    if (generations.isFirstGeneration) {
      this.order = interleave(creaturesBySpecies(scenarioSpecies(generations), generations.strategyPopulation));
    }
    super.populate(generations, parents);
  }

  protected firstGenerationGenome(generations: WorldGenerations, index: number): Genome | undefined {
    const species = scenarioSpecies(generations);
    const marked = species.filter(isGeneration1);
    if (marked.length === 0) {
      if (index === 0) console.warn("DefaultSpeciesPopulation: no species of generation 1, generation 1 has random genomes");
      return undefined;
    }
    const entry = this.order[index] !== undefined ? species[this.order[index]] : marked[index % marked.length];
    return new Genome(entry.genome.slice());
  }

  protected firstGenerationMutates(generations: WorldGenerations, index: number): boolean {
    const species = scenarioSpecies(generations);
    const marked = species.filter(isGeneration1);
    if (marked.length === 0) return true;
    const entry = this.order[index] !== undefined ? species[this.order[index]] : marked[index % marked.length];
    return speciesMutates(entry);
  }

  protected firstGenerationLocks(generations: WorldGenerations, index: number): GeneLocks | null {
    const species = scenarioSpecies(generations);
    const marked = species.filter(isGeneration1);
    if (marked.length === 0) return null;
    const entry = this.order[index] !== undefined ? species[this.order[index]] : marked[index % marked.length];
    return speciesLocks(entry);
  }

  protected firstGenerationZone(generations: WorldGenerations, index: number): number | null {
    const species = scenarioSpecies(generations);
    const marked = species.filter(isGeneration1);
    if (marked.length === 0) return null;
    const entry = this.order[index] !== undefined ? species[this.order[index]] : marked[index % marked.length];
    return speciesZone(entry);
  }
}
