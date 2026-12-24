import Creature from "../../creature/Creature";
import { CONSTANTS_DEFAULT } from "../../constantsDefault";
import WorldGenerations from "../WorldGenerations";
import { SelectionFilter, selectionFilters } from "./selectionFilters";
import { SelectionRanking } from "./SelectionRanking";
import { selectionRankings } from "./selectionRankings";

export type SelectionResult = {
  /** the parents of the next generation */
  survivors: Creature[];
  /** the value of the fitness chart */
  fitnessMaxValue: number;
  /** the creatures that passed the filter */
  passedCount: number;
};

/** what files keep of a selection method: the names of its filter and its ranking */
export type SavedSelectionMethod = { filter: string; ranking: string };

export const DEFAULT_FILTER = "ReproductionAreaFilter";
export const DEFAULT_RANKING = "NoRanking";

/**
 * Chooses the parents of the next generation: the filter decides which living creatures can be
 * parents, and the ranking which of them are. See docs/reference/population-and-selection.md
 */
export default class SelectionMethod {
  constructor(readonly filter: SelectionFilter, readonly ranking: SelectionRanking) {}

  /**
   * Called at the end of a generation. Chooses among generations.selectableCreatures: the fixed
   * copies (fixedSpecies.ts) are never survivors
   */
  getSurvivors(generations: WorldGenerations): SelectionResult {
    const { filter, ranking } = this;
    const all = generations.selectableCreatures;
    // a creature killed in the last step can still be in the list
    const passed = all.filter((creature) => creature.isAlive && filter.passes(creature, generations));
    let survivors = passed;
    if (ranking.rank) {
      const share = generations.worldController.simData.constants?.SELECTION_TOP_SURVIVORS ?? CONSTANTS_DEFAULT.SELECTION_TOP_SURVIVORS;
      // a share of all the creatures, not of those that pass, so that a strict filter does not shrink the
      // next generation's parents twice. At least one survivor, or a small population would die out
      const top = Math.max(1, Math.floor(all.length * share));
      survivors = ranking.rank(passed, generations).slice(0, top);
    }
    const fitnessMaxValue = ranking.fitness
      ? ranking.fitness(survivors, generations) : survivalRate(survivors.length, generations.startCount);
    return { survivors, fitnessMaxValue, passedCount: passed.length };
  }
}

/** in %, of the creatures the generation started with, without the fixed copies */
export function survivalRate(count: number, startCount: number): number {
  return startCount > 0 ? Number((count / startCount * 100).toFixed(1)) : 0;
}

/** The method with these names; unknown or missing ones fall back to the default, with a warning */
export function selectionMethodOf(filterName: string = DEFAULT_FILTER, rankingName: string = DEFAULT_RANKING): SelectionMethod {
  const find = <T extends { name: string }>(list: T[], name: string, fallback: string): T => {
    const found = list.find((item) => item.name === name);
    if (!found) console.warn("unknown selection filter or ranking: ", name);
    return found ?? list.find((item) => item.name === fallback)!;
  };
  return new SelectionMethod(find(selectionFilters, filterName, DEFAULT_FILTER), find(selectionRankings, rankingName, DEFAULT_RANKING));
}

export const serializeSelectionMethod = ({ filter, ranking }: Pick<SelectionMethod, "filter" | "ranking">): SavedSelectionMethod =>
  ({ filter: filter.name, ranking: ranking.name });

export const deserializeSelectionMethod = (saved: Partial<SavedSelectionMethod> | undefined): SelectionMethod =>
  selectionMethodOf(saved?.filter, saved?.ranking);
