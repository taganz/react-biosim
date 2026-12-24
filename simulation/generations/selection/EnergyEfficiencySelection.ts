import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";
import { livingCreatures, topSurvivors } from "./topSurvivors";

// with every cost set to 0 a creature spends nothing: it counts as if it had spent this share of its birth mass
const MIN_SPENT_PER_BIRTH_MASS = 0.01;

/**
 * Mass gained (photosynthesis and prey) ÷ mass spent living (basal consumption, thinking, moving and
 * attacking). Reproduction is left out: it is where the gain goes, not a cost of getting it
 */
export function energyEfficiency(creature: Creature): number {
  const mass = creature._mass;
  const gained = creature.waterFromPhotosynthesis + creature.waterFromPlants + creature.waterFromAnimals;
  const spent = mass.totalBasal + mass.totalThinking + mass.totalMoving + mass.totalAttacking;
  return gained / Math.max(spent, creature.massAtBirth * MIN_SPENT_PER_BIRTH_MASS);
}

/**
 * The living creatures with the highest energyEfficiency survive, as many as SELECTION_TOP_SURVIVORS
 * of all creatures. Those that gained no mass never do
 */
export default class EnergyEfficiencySelection
  implements SelectionMethod
{
  name = "EnergyEfficiencySelection";
  prettyName = "Energy Efficiency";
  isContinuous = false;
  fitnessValueName = "Energy efficiency (%)";
  controlBarFitness = {label: "Energy efficiency", unit: "%"};
  shouldResetLastCreatureIdCreatedEveryGeneration = true;

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    const efficiency = new Map<Creature, number>();
    for (const creature of livingCreatures(generations)) {
      const value = energyEfficiency(creature);
      if (value > 0) efficiency.set(creature, value);
    }
    const survivors = topSurvivors(generations, Array.from(efficiency.keys()),
      (a, b) => efficiency.get(b)! - efficiency.get(a)!);
    return {survivors, fitnessMaxValue: survivors.length > 0 ? efficiency.get(survivors[0])! * 100 : 0};
  }
}
