import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";
import { shuffle } from "../../helpers/random";

/**
 * Orders the creatures that pass the filter; the first SELECTION_TOP_SURVIVORS survive.
 * See docs/reference/population-and-selection.md
 */
export interface SelectionRanking {
  /** saved in files, and the key of the texts of the interface */
  name: string;
  label: string;
  /** The candidates from best to worst, without those that can never survive. None: every candidate survives */
  rank?(candidates: Creature[], generations: WorldGenerations): Creature[];
  /** The value of the fitness chart, from the survivors, best first (it can be empty). None: the survival rate */
  fitness?(survivors: Creature[], generations: WorldGenerations): number;
  /** If true, creatures record their distance to the goal (see Creature.goalProgress) */
  tracksGoalDistance?: boolean;
}

/** candidates from first to last, with ties broken at random and not by list order: the sort is stable */
export function sortWithRandomTies(candidates: Creature[], compare: (a: Creature, b: Creature) => number): Creature[] {
  return shuffle(candidates).sort(compare);
}

type ValueRankingOptions = {
  name: string;
  label: string;
  value: (creature: Creature) => number;
  /** the lowest values go first */
  lowest?: boolean;
  /** creatures at 0 can never survive: the place would go to one drawn at random */
  onlyPositive?: boolean;
  /** what multiplies the value in the fitness: 100 for a percentage */
  fitnessFactor?: number;
  tracksGoalDistance?: boolean;
};

/** A ranking by one number of each creature; its fitness is the value of the best survivor */
export function valueRanking({ name, label, value, lowest, onlyPositive, fitnessFactor = 1, tracksGoalDistance }: ValueRankingOptions): SelectionRanking {
  return {
    name, label, tracksGoalDistance,
    rank(candidates) {
      const values = new Map(candidates.map((creature) => [creature, value(creature)]));
      const eligible = onlyPositive ? candidates.filter((creature) => values.get(creature)! > 0) : candidates;
      const sign = lowest ? -1 : 1;
      return sortWithRandomTies(eligible, (a, b) => sign * (values.get(b)! - values.get(a)!));
    },
    fitness: (survivors) => survivors.length > 0 ? value(survivors[0]) * fitnessFactor : 0,
  };
}
