import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";
import { livingCreatures, topSurvivors } from "./topSurvivors";
import { preyDistances } from "./PreyCaughtSelection";

/** animals a hunter must kill for its efficiency to count: one lucky bite would give 100% */
export const HUNTING_EFFICIENCY_MIN_KILLS = 3;

/** animals killed ÷ attacks made */
export function huntingEfficiency(creature: Creature): number {
  return creature.attackCount > 0 ? creature.animalKillCount / creature.attackCount : 0;
}

/**
 * The living hunters that kill the most animals per attack survive, as many as SELECTION_TOP_SURVIVORS
 * of all creatures, at least one. Those with HUNTING_EFFICIENCY_MIN_KILLS or more go first, ranked by
 * efficiency and then by kills; the rest follow by kills, and by how close they end to a prey, as in
 * Prey Caught, so a pack that does not hunt yet is still pushed towards its prey.
 * The fitness is the efficiency of the best survivor, 0 if none reached the minimum
 */
export default class HuntingEfficiencySelection
  implements SelectionMethod
{
  name = "HuntingEfficiencySelection";
  prettyName = "Hunting Efficiency";
  isContinuous = false;
  fitnessValueName = "Hunting efficiency (%)";
  controlBarFitness = {label: "Hunting efficiency", unit: "%"};
  shouldResetLastCreatureIdCreatedEveryGeneration = true;

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    const alive = livingCreatures(generations);
    const distance = preyDistances(generations, alive);
    // 0 below the minimum, so those are ranked by kills
    const efficiency = (creature: Creature) =>
      creature.animalKillCount >= HUNTING_EFFICIENCY_MIN_KILLS ? huntingEfficiency(creature) : 0;
    // Infinity - Infinity is NaN: a tie
    const survivors = topSurvivors(generations, alive, (a, b) =>
      efficiency(b) - efficiency(a) || b.animalKillCount - a.animalKillCount || (distance.get(a)! - distance.get(b)!) || 0);
    return {survivors, fitnessMaxValue: survivors.length > 0 ? efficiency(survivors[0]) * 100 : 0};
  }
}
