import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import { shuffle } from "../../helpers/random";

/**
 * The first candidates in the order of compare, as many as SELECTION_TOP_SURVIVORS of all the
 * selectable creatures (not of the candidates), at least one. Empty without candidates
 */
export function topSurvivors(
  generations: WorldGenerations, candidates: Creature[], compare: (a: Creature, b: Creature) => number
): Creature[] {
  const share = generations.worldController.simData.constants.SELECTION_TOP_SURVIVORS;
  const top = Math.max(1, Math.floor(generations.selectableCreatures.length * share));
  // shuffled first so that ties are broken at random, not by list order; the sort is stable
  return shuffle(candidates).sort(compare).slice(0, top);
}

/** the selectable creatures still alive: a creature killed in the last step can still be in the list */
export function livingCreatures(generations: WorldGenerations): Creature[] {
  return generations.selectableCreatures.filter((creature) => creature.isAlive);
}
