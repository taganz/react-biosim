import { shuffle } from "@/simulation/helpers/random";
import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import PopulationStrategy from "./PopulationStrategy";
import {GridPosition} from "../../world/grid/Grid";


export default class AsexualRandomPopulation implements PopulationStrategy {

  name = "AsexualRandomPopulation";
  populate(worldGenerations: WorldGenerations, parents?: Creature[]): void {
    //const creatures: Creature[] = [];

    // First generation
    if (worldGenerations.currentGen === 1) {
      for (let i = 0; i < worldGenerations.strategyPopulation; i++) {
        
        // Generate the creature
        let position : GridPosition | null = worldGenerations.grid.getRandomAvailablePosition();
        if (position != null) {
          worldGenerations.newCreature(position, true);
        }
        else {
          console.warn("no free position found");
        }
      }

    } else {
    
      if (!parents) {
          throw new Error ("generations > 0 should have parents");
      }

      // Determine how many children per parent are needed
      const childrenPerParent = Math.max(
        Math.ceil(worldGenerations.strategyPopulation / parents.length),
        1
      );
      let totalNeededCreatures = worldGenerations.strategyPopulation - parents.length;
      
      // Add extra creatures to achieve the target population, but
      // we want all survivors to have at least one children
      let shuffledParents = shuffle(parents);

      //===================================================
      //TODO RD 23/4/25 - PROVES LIMITAR A INITIAL POPULATION
      if (totalNeededCreatures < 0 ) {
        for (let parentIdx = 0; parentIdx < worldGenerations.strategyPopulation; parentIdx++) {
          const parent = shuffledParents[parentIdx];
          let position : GridPosition | null = worldGenerations.grid.getRandomAvailablePosition();
          if (position != null) {
            worldGenerations.newCreature(position, false, parent.brain.genome, parent);
          }
          else {
            console.warn("no free position found 2");
          }
        }
        return;
      }
      //===================================================



      for (let parentIdx = 0; parentIdx < shuffledParents.length; parentIdx++) {
        const parent = shuffledParents[parentIdx];
        for (let childIdx = 0; childIdx < childrenPerParent; childIdx++) {
          if (childIdx === 0 || totalNeededCreatures > 0) {
            if (childIdx > 0) {
              totalNeededCreatures--;
            }
            let position : GridPosition | null = worldGenerations.grid.getRandomAvailablePosition();
            if (position != null) {
              worldGenerations.newCreature(position, false, parent.brain.genome, parent);
            }
            else {
              console.warn("no free position found 2");
            }
          }
        }
      }
    }

  }
}
