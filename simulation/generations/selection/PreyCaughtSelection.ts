import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import SelectionMethod from "./SelectionMethod";
import { shuffle } from "../../helpers/random";

/**
 * The living creatures that killed the most animals (Creature.animalKillCount) survive, as many as
 * SELECTION_TOP_SURVIVORS of the selectable creatures, at least one. Creatures with the same kills (no
 * kills, in the first generations) are ranked by how close they end to a prey they can eat, so a pack
 * that has not learnt to hunt yet is still pushed towards its prey instead of drifting or dying out.
 * The fitness is the number of animals killed by all selectable creatures in the generation: the prey
 * caught by the pack. Meant for hunters that evolve among fixed prey (fixed species).
 */
export default class PreyCaughtSelection
  implements SelectionMethod
{
  name = "PreyCaughtSelection";
  prettyName = "Prey Caught";
  isContinuous = false;
  fitnessValueName = "Prey caught";
  controlBarFitness = {label: "Prey caught"};
  shouldResetLastCreatureIdCreatedEveryGeneration = true;

  getSurvivors(generations: WorldGenerations): {survivors: Creature[], fitnessMaxValue : number} {
    const topPercentSelected = generations.worldController.simData.constants.SELECTION_TOP_SURVIVORS;
    const all = generations.selectableCreatures;
    // the kills of the creatures that died count too: the prey were caught
    const caught = all.reduce((sum, creature) => sum + creature.animalKillCount, 0);
    // a creature killed in the last step can still be in the list
    const alive = all.filter((creature) => creature.isAlive);
    const distance = preyDistances(generations, alive);
    // shuffled first so that full ties are broken at random; the sort is stable. Infinity - Infinity is NaN: a tie
    const sorted = shuffle(alive).sort((a, b) =>
      b.animalKillCount - a.animalKillCount || (distance.get(a)! - distance.get(b)!) || 0);
    const top = Math.max(1, Math.floor(all.length * topPercentSelected));
    return {survivors: sorted.slice(0, top), fitnessMaxValue: caught};
  }
}

/**
 * For each creature, the distance (diagonal steps count as 1) to the closest living creature it can eat
 * at the end of the generation; Infinity if there is none
 */
export function preyDistances(generations: WorldGenerations, hunters: readonly Creature[]): Map<Creature, number> {
  const living = generations.currentCreatures.filter((creature) => creature != null && creature.isAlive);
  const result = new Map<Creature, number>();
  for (const hunter of hunters) {
    let best = Infinity;
    const [x, y] = hunter.position;
    for (const prey of living) {
      if (!hunter._attack.canEat(prey)) continue;
      const d = Math.max(Math.abs(prey.position[0] - x), Math.abs(prey.position[1] - y));
      if (d < best) best = d;
    }
    result.set(hunter, best);
  }
  return result;
}
