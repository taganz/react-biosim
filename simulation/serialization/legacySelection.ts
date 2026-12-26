import type { SavedSelectionMethod } from "../generations/selection/SelectionMethod";

/*
Up to save format 7 a selection method was one class name, and three of them had a share of
survivors of their own. Now it is a filter and a ranking, with one share, SELECTION_TOP_SURVIVORS.
The old names are still read in files of any version, in config files and in the options of the
headless runner. This module imports nothing from the engine at run time: the gallery uses it too.
*/

const method = (filter: string, ranking: string): SavedSelectionMethod => ({ filter, ranking });

// every old method that ranked only asked the creatures to be alive
const RANKED = ["Random", "GreatestDistance", "GoalDistance", "GreatestMass", "PlantMassEaten", "AnimalMassEaten",
  "GeneTrait", "PreyCaught", "MostChildren", "EnergyEfficiency", "HuntingEfficiency", "Photosynthesis", "SimplestBrain"];

const LEGACY_METHODS: Record<string, SavedSelectionMethod> = {
  InsideReproductionAreaSelection: method("ReproductionAreaFilter", "NoRanking"),
  AliveSelection: method("AliveFilter", "NoRanking"),
  ReproductionSelection: method("BornFilter", "NoRanking"),
  ...Object.fromEntries(RANKED.map((name) => [`${name}Selection`, method("AliveFilter", `${name}Ranking`)])),
};

// the shares that are gone: the ranking each one applied to, its name and its default
const LEGACY_SHARES: Record<string, { name: string; missing: number }> = {
  GreatestDistanceRanking: { name: "GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS", missing: 0.05 },
  GoalDistanceRanking: { name: "GOAL_DISTANCE_SELECTION_TOP_SURVIVORS", missing: 0.05 },
  RandomRanking: { name: "RANDOM_SELECTION_SURVIVORS", missing: 0.5 },
};
const LEGACY_SHARE_NAMES = Object.values(LEGACY_SHARES).map(({ name }) => name);

// Simplest Brain chose among the creatures inside the reproduction areas, if the map had any
const hasReproductionArea = (objects: unknown) => Array.isArray(objects)
  && objects.some((object) => /ReproductionArea$/.test(String(object?.type)));

/**
 * The parsed file, or part of one (overrides), with the selection method as a filter and a ranking, and
 * the share of an old method in SELECTION_TOP_SURVIVORS. The same object if there is nothing to change.
 * rankingBelow: the ranking of the base, when the overrides do not choose one
 */
export function withFilterAndRanking(data: any, rankingBelow?: string): any {
  const saved = data?.worldGenerationsData?.selectionMethod;
  const isLegacy = typeof saved === "string";
  const oldNames = LEGACY_SHARE_NAMES.filter((name) => data?.constants && name in data.constants);
  if (!isLegacy && oldNames.length === 0) return data;

  let selectionMethod = saved;
  if (isLegacy) {
    if (!(saved in LEGACY_METHODS)) console.warn("unknown selection method: ", saved);
    selectionMethod = LEGACY_METHODS[saved] ?? LEGACY_METHODS.InsideReproductionAreaSelection;
    if (saved === "SimplestBrainSelection" && hasReproductionArea(data.worldObjects)) {
      selectionMethod = method("ReproductionAreaFilter", "SimplestBrainRanking");
    }
  }
  const share = LEGACY_SHARES[selectionMethod?.ranking ?? rankingBelow];
  let constants = data.constants;
  if (oldNames.length > 0) {
    constants = { ...constants };
    for (const name of oldNames) delete constants[name];
  }
  if (share && (isLegacy || oldNames.includes(share.name))) {
    constants = { ...constants, SELECTION_TOP_SURVIVORS: data.constants?.[share.name] ?? share.missing };
  }
  return {
    ...data,
    ...(constants === undefined ? {} : { constants }),
    ...(isLegacy ? { worldGenerationsData: { ...data.worldGenerationsData, selectionMethod } } : {}),
  };
}
