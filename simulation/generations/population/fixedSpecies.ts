import WorldGenerations from "../WorldGenerations";
import Genome from "../../creature/brain/Genome";
import { GeneLocks, readLocks } from "../../creature/brain/geneLocks";
import { GridPosition } from "../../world/grid/Grid";
import { countsByWeight, interleave } from "./shares";
import { countsByArea, planPlacement, positionInArea, spawnAreas, speciesZone } from "./spawnZones";

/*
The species of the scenario (constants.POPULATION_DEFAULT_SPECIES, marked in the Lab) have two marks:
- generation1 (true when missing, as in files saved before the mark): the Lab Species strategy
  starts generation 1 with it, in proportion to its share;
- fixed (a percentage from 0 to 100, unmarked when missing): with any population strategy, every
  generation, the first one included, has that part of the population as copies of the species,
  without mutation. The strategy makes the rest (WorldGenerations.strategyPopulation).
A species can also have a zone (a spawn zone number of the map): its creatures of generation 1 and
its fixed copies are born in that zone. Without one, or with a number the map does not have, in any.
mutates (true when missing) false: its creatures of generation 1 and their descendants never mutate,
so its children are exact copies of it (Creature.mutates).
locks ({ sensors, actions }, names; none when missing): its creatures of generation 1, its fixed copies
and their descendants never lose by mutation the last gene of those sensors and actions (geneLocks.ts).
The copies are marked (Creature.fixedCopy): they are left out of the survival rate and are never
parents, since their species comes back every generation anyway.
*/

export type ScenarioSpeciesMarks = { share?: unknown; generation1?: unknown; fixed?: unknown; zone?: unknown; mutates?: unknown; locks?: unknown };

/** whether the Lab Species strategy starts generation 1 with the species */
export const isGeneration1 = (species: { generation1?: unknown }) => species.generation1 !== false;

/** whether the creatures of the species and their descendants mutate: unless it is marked not to */
export const speciesMutates = (species: { mutates?: unknown }) => species.mutates !== false;

/** the sensors and actions locked in the species, null for none */
export const speciesLocks = (species: { locks?: unknown }): GeneLocks | null => readLocks(species.locks);

/** whether the species is fixed in every generation */
export const isFixed = (species: { fixed?: unknown }) => typeof species.fixed === "number";

/** The fixed percentage of a species: its `fixed` from 0 to 100 when it is marked fixed, otherwise 0 */
export function speciesFixed(species: { fixed?: unknown }): number {
  const fixed = species.fixed;
  return typeof fixed === "number" && Number.isFinite(fixed) && fixed > 0 ? Math.min(100, fixed) : 0;
}

/**
 * How many of `total` creatures of each generation are fixed copies of each species: fixed% of total,
 * rounded. If the percentages add up to more than 100, they share the whole population in proportion
 * to them. The rounding goes to the largest remainders, ties to the species higher in the list.
 */
export function fixedCreaturesBySpecies(species: readonly { fixed?: unknown }[], total: number): number[] {
  const percents = species.map(speciesFixed);
  const sum = percents.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total <= 0) return species.map(() => 0);
  const fixedTotal = Math.min(total, Math.round(total * sum / 100));
  return countsByWeight(percents, fixedTotal);
}

/** the species of the scenario */
export function scenarioSpecies(generations: WorldGenerations): { name: string; genome: number[]; share?: number; generation1?: boolean; fixed?: number; zone?: number; mutates?: boolean; locks?: GeneLocks }[] {
  return generations.worldController.simData.constants.POPULATION_DEFAULT_SPECIES ?? [];
}

/** how many fixed copies each generation has */
export function fixedTotal(generations: WorldGenerations): number {
  return fixedCreaturesBySpecies(scenarioSpecies(generations), generations.initialPopulation).reduce((a, b) => a + b, 0);
}

/**
 * Adds the fixed copies of the generation: born like generation 1 (without mutation, a root species),
 * mixed in the order they are created and placed in the spawn areas by size (those of a species with a
 * zone, in the areas of that zone), or at random without any.
 */
export function addFixedCreatures(generations: WorldGenerations): void {
  const species = scenarioSpecies(generations);
  const order = interleave(fixedCreaturesBySpecies(species, generations.initialPopulation));
  if (order.length === 0) return;
  const grid = generations.grid;
  const areas = spawnAreas(grid);
  const plan = planPlacement(areas, order.map((index) => speciesZone(species[index])));
  // how many creatures each area must hold: its share of the whole generation, or more when a zone gets more
  const zoneSizes = countsByArea(areas, generations.initialPopulation);
  order.forEach((index, i) => {
    let position: GridPosition | null;
    if (areas.length > 0) {
      const area = plan.area[i];
      position = positionInArea(grid, areas[area], Math.max(zoneSizes[area], plan.counts[area]));
    } else {
      position = grid.getRandomAvailablePosition();
    }
    if (position == null) {
      console.warn("no position for a fixed creature");
      return;
    }
    const creature = generations.newCreature(position, true, new Genome(species[index].genome.slice()));
    creature.fixedCopy = true;
    creature.locks = speciesLocks(species[index]);
    if (areas.length > 0) creature.spawnZone = plan.zone[i];
  });
}
