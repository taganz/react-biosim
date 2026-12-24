import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";
import { livingCreatures, topSurvivors } from "./topSurvivors";

/** connections its brain computes per step, on average: those of its network × its stamina */
export function brainActivity(creature: Creature): number {
  return creature.brain.brain.connections.length * creature.brain.stamina;
}

/**
 * Of the living creatures inside a reproduction area when the generation ends, those with the lowest
 * brainActivity survive, as many as SELECTION_TOP_SURVIVORS of all creatures. On a map without
 * reproduction areas every living creature is a candidate. The area (or staying alive, with
 * metabolism) is the task: without one, the simplest brain is the one that does nothing.
 * The fitness is the activity of the best survivor, so lower is better
 */
export default class SimplestBrainSelection
  implements SelectionMethod
{
  name = "SimplestBrainSelection";
  prettyName = "Simplest Brain";
  isContinuous = false;
  fitnessValueName = "Brain activity (connections per step)";
  controlBarFitness = {label: "Brain activity"};
  shouldResetLastCreatureIdCreatedEveryGeneration = true;

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    let candidates = livingCreatures(generations);
    const isReproductionArea = (object: {areaType?: number}) => object.areaType === 0;
    if (generations.worldController.objects.some(isReproductionArea)) {
      candidates = candidates.filter((creature) =>
        generations.grid.cell(creature.position[0], creature.position[1]).objects.some(isReproductionArea));
    }
    const survivors = topSurvivors(generations, candidates, (a, b) => brainActivity(a) - brainActivity(b));
    return {survivors, fitnessMaxValue: survivors.length > 0 ? brainActivity(survivors[0]) : 0};
  }
}
