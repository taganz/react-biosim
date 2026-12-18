import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";
import { shuffle } from "../../helpers/random";
import { CONSTANTS_DEFAULT } from "../../constantsDefault";

/**
 * Neutral selection: a share of the living creatures (RANDOM_SELECTION_SURVIVORS, half by default)
 * survives, drawn at random, whatever their genes or where they are. Nothing is selected, so the
 * share of each genome changes only by chance from one generation to the next: genetic drift.
 */
export default class RandomSelection implements SelectionMethod {
  name = "RandomSelection";
  prettyName = "RandomSelection";
  isContinuous = false;
  fitnessValueName = "Survival rate (%)";
  shouldResetLastCreatureIdCreatedEveryGeneration = true;

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    // older files have no value
    const share = generations.worldController.simData.constants.RANDOM_SELECTION_SURVIVORS
      ?? CONSTANTS_DEFAULT.RANDOM_SELECTION_SURVIVORS;
    const living = generations.selectableCreatures.filter((creature) => creature.isAlive);
    if (living.length === 0) return {survivors: [], fitnessMaxValue: 0};
    // at least one survivor, or a small population would die out
    const count = Math.min(living.length, Math.max(1, Math.round(living.length * share)));
    const survivors = shuffle(living).slice(0, count);
    // of the creatures the generation started with, without the fixed copies
    const fit = generations.startCount > 0 ? Number((survivors.length / generations.startCount * 100).toFixed(1)) : 0;
    return {survivors, fitnessMaxValue: fit};
  }
}
