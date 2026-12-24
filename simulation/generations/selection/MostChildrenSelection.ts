import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";
import { livingCreatures, topSurvivors } from "./topSurvivors";

/**
 * The living creatures that had the most children with the Reproduction action (Creature.childrenCount)
 * survive, as many as SELECTION_TOP_SURVIVORS of all creatures. Those without children never do
 */
export default class MostChildrenSelection
  implements SelectionMethod
{
  name = "MostChildrenSelection";
  prettyName = "Most Children";
  isContinuous = false;
  fitnessValueName = "Most children";
  controlBarFitness = {label: "Most children"};
  shouldResetLastCreatureIdCreatedEveryGeneration = true;

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    const parents = livingCreatures(generations).filter((creature) => creature.childrenCount > 0);
    const survivors = topSurvivors(generations, parents, (a, b) => b.childrenCount - a.childrenCount);
    return {survivors, fitnessMaxValue: survivors[0]?.childrenCount ?? 0};
  }
}
