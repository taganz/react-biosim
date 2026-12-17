import { shuffle } from "@/simulation/helpers/random";
import WorldGenerations from "../WorldGenerations";
import {GridPosition} from "../../world/grid/Grid";
import Genome from "../../creature/brain/Genome";
import Creature from "../../creature/Creature";
import PopulationStrategy from "./PopulationStrategy";
import type { GeneLocks } from "../../creature/brain/geneLocks";
import { planPlacement, positionInArea, spawnAreas, zoneOfCreature } from "./spawnZones";

/**
 * With spawn areas, generation 1 is split among them in proportion to their size (a creature with a
 * zone, among the areas of its zone), and each child is placed in the spawn zone of its parent's lineage. Without spawn areas it works like AsexualRandomPopulation.
 */
export default class AsexualZonePopulation implements PopulationStrategy {
  name = "AsexualZonePopulation";

  /** The genome of the index-th creature of generation 1; undefined gives it a random one */
  protected firstGenerationGenome(_generations: WorldGenerations, _index: number): Genome | undefined {
    return undefined;
  }

  /** Whether the index-th creature of generation 1 and its descendants mutate */
  protected firstGenerationMutates(_generations: WorldGenerations, _index: number): boolean {
    return true;
  }

  /** The sensors and actions the index-th creature of generation 1 and its descendants keep */
  protected firstGenerationLocks(_generations: WorldGenerations, _index: number): GeneLocks | null {
    return null;
  }

  /** The spawn zone number of the index-th creature of generation 1; null for any zone */
  protected firstGenerationZone(_generations: WorldGenerations, _index: number): number | null {
    return null;
  }

  populate(generations: WorldGenerations, parents?: Creature[]): void {
    const grid = generations.grid;
    const areas = spawnAreas(grid);

    // First generation
    if (generations.isFirstGeneration) {
      if (areas.length === 0) {
        for (let i = 0; i < generations.strategyPopulation; i++) {
          const position = grid.getRandomAvailablePosition();
          if (position != null) {
            const creature = generations.newCreature(position, true, this.firstGenerationGenome(generations, i));
            creature.mutates = this.firstGenerationMutates(generations, i);
            creature.locks = this.firstGenerationLocks(generations, i);
          }
          else {
            console.warn("no position for creature");
          }
        }
        return;
      }
      const targets = [...new Array(generations.strategyPopulation)].map((_, i) => this.firstGenerationZone(generations, i));
      const plan = planPlacement(areas, targets);
      targets.forEach((_, i) => {
        const area = plan.area[i];
        const position = positionInArea(grid, areas[area], plan.counts[area]);
        const creature = generations.newCreature(position, true, this.firstGenerationGenome(generations, i));
        creature.mutates = this.firstGenerationMutates(generations, i);
        creature.locks = this.firstGenerationLocks(generations, i);
        creature.spawnZone = plan.zone[i];
      });

    } else if (parents) {
      const childParents = AsexualZonePopulation.parentOfEachChild(generations.strategyPopulation, parents);

      if (areas.length === 0) {
        for (const parent of childParents) {
          const position : GridPosition | null = grid.getRandomAvailablePosition();
          if (position != null) {
            generations.newCreature(position, false, parent.brain.genome, parent);
          }
          else {
            console.warn("no free position found 2");
          }
        }
        return;
      }

      const plan = planPlacement(areas, childParents.map((parent) => zoneOfCreature(parent, areas, grid)));
      childParents.forEach((parent, i) => {
        const area = plan.area[i];
        const child = generations.newCreature(positionInArea(grid, areas[area], plan.counts[area]), false, parent.brain.genome, parent);
        child.spawnZone = plan.zone[i];
      });
    }
  }

  /**
   * The parent of each child of the next generation, in birth order. Every survivor has at least one
   * child; with more survivors than initialPopulation, only the first initialPopulation of the shuffle have one.
   */
  static parentOfEachChild(initialPopulation: number, parents: Creature[]): Creature[] {
    if (initialPopulation <= 0 || parents.length === 0) return [];
    const shuffledParents = shuffle(parents);
    if (parents.length > initialPopulation) {
      return shuffledParents.slice(0, initialPopulation);
    }
    const childrenPerParent = Math.max(Math.ceil(initialPopulation / parents.length), 1);
    let totalNeededCreatures = initialPopulation - parents.length;
    const result: Creature[] = [];
    for (const parent of shuffledParents) {
      for (let childIdx = 0; childIdx < childrenPerParent; childIdx++) {
        if (childIdx === 0 || totalNeededCreatures > 0) {
          if (childIdx > 0) {
            totalNeededCreatures--;
          }
          result.push(parent);
        }
      }
    }
    return result;
  }
}
