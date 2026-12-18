import WorldGenerations from "@/simulation/generations/WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";

/**
 * Every creature still alive at the last step of the generation survives, wherever it is. Meant for
 * runs with metabolism, where the creatures that do not get enough water or food die during the
 * generation: surviving is the test. Without metabolism nobody dies, so everybody survives.
 */
export default class AliveSelection implements SelectionMethod {
  name = "AliveSelection";
  prettyName = "AliveSelection";
  isContinuous = false;
  fitnessValueName = "Survival rate (%)";
  shouldResetLastCreatureIdCreatedEveryGeneration = true;

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    const survivors = generations.selectableCreatures.filter((creature) => creature.isAlive);
    // of the creatures the generation started with, without the fixed copies
    const fit = generations.startCount > 0 ? Number((survivors.length/generations.startCount*100).toFixed(1)) : 0;
    return {survivors, fitnessMaxValue: fit};
  }
}
