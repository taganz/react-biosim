import { shuffle } from "@/simulation/helpers/random";
import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import PopulationStrategy from "./PopulationStrategy";
import { addCreaturesFromGenus, addCreaturesFromParent } from "./addCreatures";
import { isAnimal } from "../../creature/genus";

/* 
  WORK

  populate with a given distribution of plants and animals

  plants are created by trophic level
  animals are created from parents (small animals in generation 1)

*/
const ANIMALS_PROPORTION = 0.2;

export default class PlantHerbivorePopulation implements PopulationStrategy {
  name = "PlantHerbivorePopulation";


  populate(worldGenerations: WorldGenerations, attackPlantParents?: Creature[]): void {

    if (worldGenerations.currentGen === 1) {
        addCreaturesFromGenus(worldGenerations, "animal_small", worldGenerations.strategyPopulation*ANIMALS_PROPORTION );
        addCreaturesFromGenus(worldGenerations, "plant", worldGenerations.strategyPopulation*(1-ANIMALS_PROPORTION) );
    } 
    else {
      if (!attackPlantParents) {throw new Error ("generations > 0 should have parents");}

      // only animal parents will be taken into account; other selection methods
      // than Greatest Mass also let plants survive, and those are dropped
      const parents = attackPlantParents.filter(item => isAnimal(item._genus));
      if (parents.length != attackPlantParents.length) {
        console.warn(`PlantHerbivorePopulation ignored ${attackPlantParents.length - parents.length} survivors that are not animals`);
      }

      let totalNeededCreatures = worldGenerations.strategyPopulation*ANIMALS_PROPORTION - parents.length;
      
      // more parents that needed creatures?
      if (totalNeededCreatures < 0 ) {
        for (let parentIdx = 0; parentIdx < worldGenerations.strategyPopulation*ANIMALS_PROPORTION; parentIdx++) {
          addCreaturesFromParent(worldGenerations, parents[parentIdx], 1);
        }
      }
      else {
        // Add extra creatures to achieve the target population, but
        // we want all survivors to have at least one children
        let shuffledParents = shuffle(parents);
        const childrenPerParent = Math.max(
          Math.ceil(worldGenerations.strategyPopulation * ANIMALS_PROPORTION / parents.length),
          1
        );

        for (let parentIdx = 0; parentIdx < shuffledParents.length; parentIdx++) {
          const parent = shuffledParents[parentIdx];
          for (let childIdx = 0; childIdx < childrenPerParent; childIdx++) {
            if (childIdx === 0 || totalNeededCreatures > 0) {
              if (childIdx > 0) {
                totalNeededCreatures--;
              }
              addCreaturesFromParent(worldGenerations, parent, 1);
            }
          }
        }
      }

      // now add plants to complete population, also when there were more parents than needed
      addCreaturesFromGenus(worldGenerations, "plant", worldGenerations.strategyPopulation*(1-ANIMALS_PROPORTION) );
    }

  }
}
