import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import { SelectionRanking, sortWithRandomTies } from "./SelectionRanking";

/**
 * The creatures that killed the most animals go first (Creature.animalKillCount). Creatures with the same
 * kills (no kills, in the first generations) are ranked by how close they end to a prey they can eat, so a
 * pack that has not learnt to hunt yet is still pushed towards its prey instead of drifting or dying out.
 * The fitness is the number of animals killed by all the creatures that evolve, dead ones included: the
 * prey caught by the pack. Meant for hunters that evolve among fixed prey (fixed species).
 */
export const preyCaughtRanking: SelectionRanking = {
  name: "PreyCaughtRanking",
  label: "Prey Caught",
  rank: (candidates, generations) => {
    const closer = closerToPrey(generations, candidates);
    return sortWithRandomTies(candidates, (a, b) => b.animalKillCount - a.animalKillCount || closer(a, b));
  },
  fitness: (_, generations) => generations.selectableCreatures.reduce((sum, creature) => sum + creature.animalKillCount, 0),
};

/** animals a hunter must kill for its efficiency to count: one lucky bite would give 100% */
export const HUNTING_EFFICIENCY_MIN_KILLS = 3;

/** animals killed ÷ attacks made; 0 below the minimum kills, so those creatures are ranked by kills */
function huntingEfficiency(creature: Creature): number {
  return creature.animalKillCount >= HUNTING_EFFICIENCY_MIN_KILLS && creature.attackCount > 0
    ? creature.animalKillCount / creature.attackCount : 0;
}

/**
 * The hunters that kill the most animals per attack go first, then by kills, and then by how close they end
 * to a prey, as in Prey Caught. The fitness is the efficiency of the best one, 0 if none reached the minimum kills
 */
export const huntingEfficiencyRanking: SelectionRanking = {
  name: "HuntingEfficiencyRanking",
  label: "Hunting Efficiency",
  rank: (candidates, generations) => {
    const closer = closerToPrey(generations, candidates);
    return sortWithRandomTies(candidates, (a, b) =>
      huntingEfficiency(b) - huntingEfficiency(a) || b.animalKillCount - a.animalKillCount || closer(a, b));
  },
  fitness: (survivors) => survivors.length > 0 ? huntingEfficiency(survivors[0]) * 100 : 0,
};

// compares two hunters by the distance to their closest prey; two without prey (Infinity - Infinity is NaN) tie
function closerToPrey(generations: WorldGenerations, hunters: readonly Creature[]) {
  const distance = preyDistances(generations, hunters);
  return (a: Creature, b: Creature) => (distance.get(a)! - distance.get(b)!) || 0;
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
