import WorldGenerations from "@/simulation/generations/WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";

export default class InsideReproductionAreaSelection
  implements SelectionMethod
{
  name = "InsideReproductionAreaSelection";
  prettyName = "InsideReproductionAreaSelection";
  isContinuous = false;
  fitnessValueName = "Survival rate (%)";
  shouldResetLastCreatureIdCreatedEveryGeneration = true;
  
  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    const parents = [];

    for (const creature of generations.selectableCreatures) {
      const gridPoint = generations.grid.cell(creature.position[0], creature.position[1]);

      if (
        creature.isAlive &&
        gridPoint.objects.find((obj) => obj.areaType === 0)
      ) {
        parents.push(creature);
      }
    }

    // of the creatures the generation started with, without the fixed copies
    const fit = generations.startCount > 0 ? Number((parents.length/generations.startCount*100).toFixed(1)) : 0;

    return {survivors: parents, fitnessMaxValue: fit};
  }
}
