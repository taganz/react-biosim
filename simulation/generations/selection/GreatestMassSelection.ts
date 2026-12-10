import WorldGenerations from "../WorldGenerations";
import { isAnimal } from "../../creature/genus";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";


/*

  1/6/24 - only selecting animals



*/

export default class GreatestMassSelection
  implements SelectionMethod
{
  name = "GreatestMassSelection";
  prettyName = "GreatestMass (animals)";  //TODO update when changed
  isContinuous = false;
  fitnessValueName = "Greatest mass";
  controlBarFitness = {label: "Greatest mass"};
  shouldResetLastCreatureIdCreatedEveryGeneration = true;

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    const topPercentSelected = generations.worldController.simData.constants.GREATEST_MASS_SELECTION_TOP_SURVIVORS;  
   
    const creaturesPreSelection = generations.selectableCreatures.filter(item => isAnimal(item._genus));
    console.warn("greatest mass selction only selecting animals");

    const massSorted : Creature [] = creaturesPreSelection.sort((a, b) =>{ return b.mass - a.mass});
    const top = Math.floor(generations.selectableCreatures.length * topPercentSelected);   
    const fitMax = massSorted[0]?.mass ?? 0;
    //console.log(worldController.currentGen, worldController.currentStep, " max value: ", fitMax, " cut value: ", distanceValuesSorted[top]?.distanceCovered);
    const parents = massSorted.slice(0, top)
    
    console.log(`GreatestMassSelection generation ${generations.currentGen}`);
    // no animals, or too few creatures for the top percentage: there are no parents to log
    if (parents.length > 0) {
      console.log(`top animal ${parents[0].id} mass ${parents[0].mass.toFixed(1)} massAtBirth ${parents[0].massAtBirth}`);
      console.log(parents[0].brain.genome.toString(generations));
    }
    
    return {survivors: parents, fitnessMaxValue: fitMax};
  }

}
