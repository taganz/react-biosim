import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";
import { shuffle } from "../../helpers/random";

/**
 * The living creatures that gained the most mass eating other animals (Creature.waterFromAnimals) survive,
 * as many as SELECTION_TOP_SURVIVORS of all creatures. Those that ate no animal never do
 */
export default class AnimalMassEatenSelection
  implements SelectionMethod
{
  name = "AnimalMassEatenSelection";
  prettyName = "Animal Mass Eaten";
  isContinuous = false;
  fitnessValueName = "Animal mass eaten";
  controlBarFitness = {label: "Animal mass eaten"};
  shouldResetLastCreatureIdCreatedEveryGeneration = true;

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    const topPercentSelected = generations.worldController.simData.constants.SELECTION_TOP_SURVIVORS;
    const all = generations.selectableCreatures;
    // a creature killed in the last step can still be in the list
    const eaters = all.filter((creature) => creature.isAlive && creature.waterFromAnimals > 0);
    if (eaters.length === 0) return {survivors: [], fitnessMaxValue: 0};

    // shuffled first so that ties are broken at random, not by list order; the sort is stable
    const sorted = shuffle(eaters).sort((a, b) => b.waterFromAnimals - a.waterFromAnimals);
    // at least one survivor, or a small population would die out
    const top = Math.max(1, Math.floor(all.length * topPercentSelected));

    return {survivors: sorted.slice(0, top), fitnessMaxValue: sorted[0].waterFromAnimals};
  }
}
