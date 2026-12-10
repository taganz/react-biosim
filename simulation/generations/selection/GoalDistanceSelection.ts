import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";
import { shuffle } from "../../helpers/random";
import { CONSTANTS_DEFAULT } from "../../constantsDefault";

/**
 * Keeps the creatures that got closest to the goal, the reproduction areas, measured along the free
 * cells (Creature.goalProgress), so that it measures the progress in a maze
 */
export default class GoalDistanceSelection
  implements SelectionMethod
{
  name = "GoalDistanceSelection";
  prettyName = "GoalDistanceSelection";
  isContinuous = false;
  fitnessValueName = "Progress to the goal (steps)";
  shouldResetLastCreatureIdCreatedEveryGeneration = true;
  tracksGoalDistance = true;
  controlBarFitness = {label: "Progress to goal", unit: "steps"};

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    // older files have no value
    const topPercentSelected = generations.worldController.simData.constants.GOAL_DISTANCE_SELECTION_TOP_SURVIVORS
      ?? CONSTANTS_DEFAULT.GOAL_DISTANCE_SELECTION_TOP_SURVIVORS;
    // a creature killed in the last step can still be in the list
    const living = generations.selectableCreatures.filter((creature) => creature.isAlive);
    if (living.length === 0) return {survivors: [], fitnessMaxValue: 0};

    // shuffled first so that ties, such as the many creatures at 0 in the first generations,
    // are broken at random; the sort is stable. It also leaves currentCreatures in its order
    const sorted = shuffle(living).sort((a, b) => b.goalProgress - a.goalProgress);
    // at least one survivor, or a small population would die out
    const top = Math.max(1, Math.floor(living.length * topPercentSelected));

    return {survivors: sorted.slice(0, top), fitnessMaxValue: sorted[0].goalProgress};
  }

}
