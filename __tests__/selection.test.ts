import { deserializeSelectionMethod, selectionMethodOf, serializeSelectionMethod } from "@/simulation/generations/selection/SelectionMethod";
import { selectionFilters } from "@/simulation/generations/selection/selectionFilters";
import { selectionRankings } from "@/simulation/generations/selection/selectionRankings";
import { geneTraitSettings } from "@/simulation/generations/selection/geneTraitRanking";
import { withFilterAndRanking } from "@/simulation/serialization/legacySelection";
import { FILTER_TEXT, RANKING_TEXT, rankingFitness } from "@/components/i18n/engineText";
import { runHeadless, SimulationOverrides } from "@/simulation/headless/runHeadless";
import { generationsCsv } from "@/simulation/headless/headlessOutput";

/* the selection method: a filter (who can survive) and a ranking (who does) */

const reproductionArea = { areaType: 0 };

// a world of one row, where the cells with x >= 50 are a reproduction area
const generationsWith = (creatures: any[], constants: object | number = 0.2) => ({
  worldController: { simData: { constants: typeof constants === "number" ? { SELECTION_TOP_SURVIVORS: constants } : constants } },
  grid: { cell: (x: number) => ({ objects: x >= 50 ? [reproductionArea] : [{}] }) },
  selectableCreatures: creatures,
  currentCreatures: creatures,
  startCount: creatures.length,
} as any);
const ids = (result: { survivors: any[] }) => result.survivors.map((creature) => creature.id);
const select = (filter: string, ranking: string, creatures: any[], constants?: object | number) =>
  selectionMethodOf(filter, ranking).getSurvivors(generationsWith(creatures, constants));

beforeEach(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("names", () => {
  test("every filter and ranking is saved by name and has its texts", () => {
    for (const filter of selectionFilters) {
      expect(FILTER_TEXT[filter.name]).toBeDefined();
      for (const ranking of selectionRankings) {
        const saved = serializeSelectionMethod({ filter, ranking });
        expect(saved).toEqual({ filter: filter.name, ranking: ranking.name });
        const loaded = deserializeSelectionMethod(saved);
        expect(loaded.filter).toBe(filter);
        expect(loaded.ranking).toBe(ranking);
      }
    }
    for (const ranking of selectionRankings) {
      expect(RANKING_TEXT[ranking.name]).toBeDefined();
      // a fitness of its own has a name, and the survival rate has none
      expect(rankingFitness(ranking.name, "Stamina") !== null).toBe(ranking.fitness !== undefined);
    }
    expect(Object.keys(FILTER_TEXT)).toHaveLength(selectionFilters.length);
    expect(Object.keys(RANKING_TEXT)).toHaveLength(selectionRankings.length);
  });

  test("unknown names fall back to the default, with a warning", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    expect(serializeSelectionMethod(selectionMethodOf("Nope", "Neither"))).toEqual({ filter: "ReproductionAreaFilter", ranking: "NoRanking" });
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe("filters", () => {
  // 0 is dead inside the area; 1 and 3 are inside; 2 and 3 were born during the generation
  const creatures = [
    { id: 0, isAlive: false, position: [60, 0], stepBirth: 9 }, { id: 1, isAlive: true, position: [60, 0], stepBirth: 1 },
    { id: 2, isAlive: true, position: [10, 0], stepBirth: 9 }, { id: 3, isAlive: true, position: [70, 0], stepBirth: 2 },
  ];
  test.each([
    ["AliveFilter", [1, 2, 3], 75],
    ["ReproductionAreaFilter", [1, 3], 50],
    ["BornFilter", [2, 3], 50],
  ])("%s without ranking keeps every creature that passes; the fitness is the survival rate", (filter, survivors, rate) => {
    const result = select(filter, "NoRanking", creatures);
    expect(ids(result)).toEqual(survivors);
    expect(result.fitnessMaxValue).toBe(rate);
    expect(result.passedCount).toBe(survivors.length);
  });

  test("nobody at the start or nobody left", () => {
    expect(select("AliveFilter", "NoRanking", [])).toEqual({ survivors: [], fitnessMaxValue: 0, passedCount: 0 });
  });

  test("only the filter by birth keeps the water", () => {
    expect(selectionFilters.filter((filter) => filter.keepsWater).map((filter) => filter.name)).toEqual(["BornFilter"]);
  });
});

describe("a filter and a ranking together", () => {
  const creatures = [9, 1, 8, 3, 7, 2, 6, 4, 5, 0].map((distanceCovered, id) =>
    ({ id, distanceCovered, isAlive: true, position: [id < 5 ? 10 : 60, 0] }));

  test("ranks only the creatures that pass", () => {
    const result = select("ReproductionAreaFilter", "GreatestDistanceRanking", creatures);
    // 20% of the 10 creatures, not of the 5 that pass
    expect(ids(result)).toEqual([6, 8]);
    expect(result.fitnessMaxValue).toBe(6);
    expect(result.passedCount).toBe(5);
  });

  test("if fewer than the share pass, all of them survive", () => {
    expect(select("ReproductionAreaFilter", "GreatestDistanceRanking", creatures, 0.9).survivors).toHaveLength(5);
  });

  test("nobody passes: no survivors", () => {
    expect(select("ReproductionAreaFilter", "GreatestDistanceRanking", creatures.slice(0, 5)))
      .toEqual({ survivors: [], fitnessMaxValue: 0, passedCount: 0 });
  });
});

describe("rankings", () => {
  const withValues = (values: number[], fields: (value: number) => object) =>
    values.map((value, id) => ({ id, isAlive: id !== 3, ...fields(value) }));
  const values = [0, 5, 0, 9, 2, 7, 0, 1, 3, 4];

  test.each<[string, (value: number) => object, boolean]>([
    ["GreatestDistanceRanking", (value) => ({ distanceCovered: value }), false],
    ["GoalDistanceRanking", (value) => ({ goalProgress: value }), false],
    ["GreatestMassRanking", (value) => ({ mass: value, _genus: "animal_small_mobile" }), true],
    ["PhotosynthesisRanking", (value) => ({ waterFromPhotosynthesis: value }), true],
    ["PlantMassEatenRanking", (value) => ({ waterFromPlants: value, waterFromAnimals: 100 - value }), true],
    ["AnimalMassEatenRanking", (value) => ({ waterFromAnimals: value, waterFromPlants: 100 - value }), true],
    ["MostChildrenRanking", (value) => ({ childrenCount: value }), true],
  ])("%s keeps the living creatures with the highest value", (ranking, fields, onlyPositive) => {
    // 3 is dead; 20% of 10 creatures is 2
    const result = select("AliveFilter", ranking, withValues(values, fields));
    expect(ids(result)).toEqual([5, 1]);
    expect(result.fitnessMaxValue).toBe(7);
    // at least one survivor, unless a value of 0 rules the creature out
    const zeros = select("AliveFilter", ranking, withValues([0, 0, 0], fields));
    expect(zeros.survivors).toHaveLength(onlyPositive ? 0 : 1);
    expect(zeros.fitnessMaxValue).toBe(0);
    expect(zeros.passedCount).toBe(3);
  });

  test("Greatest Mass leaves out plants", () => {
    expect(select("AliveFilter", "GreatestMassRanking", [{ id: 0, isAlive: true, _genus: "plant", mass: 5 }]).survivors).toEqual([]);
  });

  test("ties are broken at random, and the list keeps its order", () => {
    const creatures = withValues(new Array(1000).fill(0), () => ({ distanceCovered: 0 }));
    const survivors = ids(select("AliveFilter", "GreatestDistanceRanking", creatures));
    expect(survivors).toHaveLength(200);
    expect(survivors.some((id) => id >= 200)).toBe(true);
    expect(creatures.map(({ id }) => id)).toEqual([...new Array(1000).keys()]);
  });

  test("files without the share take the default, 5%", () => {
    expect(select("AliveFilter", "GreatestDistanceRanking", withValues(new Array(100).fill(1), (value) => ({ distanceCovered: value })), {})
      .survivors).toHaveLength(5);
  });

  describe("Gene Trait", () => {
    const stamina = [0.5, 0.9, 0.1, 0.7, 0.3, 0.2, 0.6, 0.4, 0.8, 1];
    const creatures = stamina.map((value, id) => ({
      id, isAlive: id !== 9, massAtBirth: 10 - id, brain: { stamina: value, detectRadius: id, oscillatorPeriod: 63 } }));
    const rank = (constants: object) => select("AliveFilter", "GeneTraitRanking", creatures, { SELECTION_TOP_SURVIVORS: 0.2, ...constants });
    test("keeps the highest or the lowest values", () => {
      const highest = rank({ SELECTION_GENE_TRAIT: "Stamina" });
      expect(ids(highest)).toEqual([1, 8]);
      expect(highest.fitnessMaxValue).toBe(0.9);
      const lowest = rank({ SELECTION_GENE_TRAIT: "BirthMass", SELECTION_GENE_TRAIT_ORDER: "lowest" });
      expect(ids(lowest)).toEqual([8, 7]);
      expect(lowest.fitnessMaxValue).toBe(2);
      expect(ids(rank({ SELECTION_GENE_TRAIT: "DetectRadius" }))).toEqual([8, 7]);
    });
    test("settings missing or invalid take the defaults", () => {
      expect(geneTraitSettings(undefined)).toEqual({ trait: "Stamina", order: "highest" });
      expect(geneTraitSettings({ SELECTION_GENE_TRAIT: "Nope", SELECTION_GENE_TRAIT_ORDER: "up" })).toEqual({ trait: "Stamina", order: "highest" });
    });
    test("the fitness is named after the trait", () => {
      expect(rankingFitness("GeneTraitRanking", "DetectRadius")).toMatchObject({ label: { en: "Detect radius" }, unit: { en: "cells" } });
    });
  });

  describe("Energy Efficiency", () => {
    const creature = (id: number, gained: number, spent: number, isAlive = true) => ({
      id, isAlive, massAtBirth: 10, waterFromPhotosynthesis: gained, waterFromPlants: 0, waterFromAnimals: 0,
      _mass: { totalBasal: spent, totalThinking: 0, totalMoving: 0, totalAttacking: 0 },
    });
    test("ranks by mass gained per mass spent, not by mass gained", () => {
      const result = select("AliveFilter", "EnergyEfficiencyRanking",
        [creature(0, 100, 100), creature(1, 30, 10), creature(2, 0, 1), creature(3, 40, 20), creature(4, 99, 1, false)], 0.4);
      expect(ids(result)).toEqual([1, 3]);
      expect(result.fitnessMaxValue).toBeCloseTo(300);
    });
    test("adds every source and every cost of living", () => {
      const all = { ...creature(0, 4, 0), waterFromPlants: 3, waterFromAnimals: 3,
        _mass: { totalBasal: 1, totalThinking: 1, totalMoving: 1, totalAttacking: 2 } };
      expect(select("AliveFilter", "EnergyEfficiencyRanking", [all]).fitnessMaxValue).toBeCloseTo(200);
    });
    test("the fitness stays finite when nothing costs mass, and nobody survives without gains", () => {
      expect(select("AliveFilter", "EnergyEfficiencyRanking", [creature(0, 1, 0)]).fitnessMaxValue).toBeCloseTo(1000);
      expect(select("AliveFilter", "EnergyEfficiencyRanking", [creature(0, 0, 5)]).survivors).toEqual([]);
    });
  });

  describe("hunters", () => {
    const hunter = (id: number, animalKillCount: number, attackCount: number, position = [0, 0], isAlive = true): any =>
      ({ id, isAlive, animalKillCount, attackCount, position, _attack: { canEat: (other: any) => other.isPrey } });
    const hunt = (ranking: string, hunters: any[], prey: any[], share: number) => {
      const generations = generationsWith(hunters, share);
      generations.currentCreatures = [...hunters, ...prey.map((position) => ({ isPrey: true, isAlive: true, position })),
        { isPrey: true, isAlive: false, position: [1, 0] }];
      return selectionMethodOf("AliveFilter", ranking).getSurvivors(generations);
    };
    test("Prey Caught: the most kills; the fitness counts the kills of all, dead ones included", () => {
      const result = hunt("PreyCaughtRanking", [hunter(0, 2, 2), hunter(1, 5, 5), hunter(2, 0, 0), hunter(3, 9, 9, [0, 0], false), hunter(4, 3, 3)], [], 0.4);
      expect(ids(result)).toEqual([1, 4]);
      expect(result.fitnessMaxValue).toBe(19);
    });
    test("Prey Caught: ties go to the closest to a living prey", () => {
      const result = hunt("PreyCaughtRanking", [hunter(0, 0, 0), hunter(1, 0, 0, [10, 10]), hunter(2, 0, 0, [20, 0]), hunter(3, 1, 1, [0, 30])],
        [[12, 13], [22, 2]], 0.75);
      expect(ids(result)).toEqual([3, 2, 1]);
    });
    test("Hunting Efficiency: kills per attack; those below the minimum kills come last", () => {
      const result = hunt("HuntingEfficiencyRanking", [hunter(0, 1, 1), hunter(1, 10, 20), hunter(2, 3, 4), hunter(3, 2, 9), hunter(4, 6, 8)], [], 1);
      // 2 and 4 are both at 75%: more kills first
      expect(ids(result)).toEqual([4, 2, 1, 3, 0]);
      expect(result.fitnessMaxValue).toBe(75);
    });
    test("Hunting Efficiency: without kills, the closest to a prey survives and the fitness is 0", () => {
      const result = hunt("HuntingEfficiencyRanking", [hunter(0, 0, 0), hunter(1, 0, 0, [8, 0])], [[10, 0]], 0.2);
      expect(ids(result)).toEqual([1]);
      expect(result.fitnessMaxValue).toBe(0);
    });
  });

  test("Simplest Brain: the fewest connections × stamina among those that pass", () => {
    const thinker = (id: number, connections: number, stamina: number, x: number) => ({
      id, isAlive: true, position: [x, 0], brain: { stamina, brain: { connections: new Array(connections) } } });
    const creatures = [thinker(0, 0, 1, 10), thinker(1, 6, 1, 60), thinker(2, 8, 0.5, 60), thinker(3, 5, 1, 70), thinker(4, 9, 1, 60)];
    const result = select("ReproductionAreaFilter", "SimplestBrainRanking", creatures, 0.4);
    expect(ids(result)).toEqual([2, 3]);
    expect(result.fitnessMaxValue).toBe(4);
    expect(ids(select("AliveFilter", "SimplestBrainRanking", creatures, 0.4))).toEqual([0, 2]);
  });
});

describe("selection methods of files up to format 7", () => {
  const old = (selectionMethod: unknown, constants?: object, worldObjects?: object[]) =>
    withFilterAndRanking({ worldGenerationsData: { selectionMethod, initialPopulation: 9 }, constants, worldObjects });

  test.each([
    ["InsideReproductionAreaSelection", "ReproductionAreaFilter", "NoRanking"],
    ["AliveSelection", "AliveFilter", "NoRanking"],
    ["ReproductionSelection", "BornFilter", "NoRanking"],
    ["PreyCaughtSelection", "AliveFilter", "PreyCaughtRanking"],
    ["GeneTraitSelection", "AliveFilter", "GeneTraitRanking"],
  ])("%s", (name, filter, ranking) => {
    const migrated = old(name, { SELECTION_TOP_SURVIVORS: 0.3, RANDOM_SELECTION_SURVIVORS: 0.5 });
    expect(migrated.worldGenerationsData).toEqual({ selectionMethod: { filter, ranking }, initialPopulation: 9 });
    expect(migrated.constants).toEqual({ SELECTION_TOP_SURVIVORS: 0.3 });
  });

  test("every old name becomes a filter and a ranking that exist", () => {
    for (const { name } of selectionRankings.filter((ranking) => ranking.rank)) {
      expect(old(name.replace("Ranking", "Selection")).worldGenerationsData.selectionMethod).toEqual({ filter: "AliveFilter", ranking: name });
    }
  });

  test("a method with a share of its own keeps it, or its old default", () => {
    const constants = { SELECTION_TOP_SURVIVORS: 0.3, GOAL_DISTANCE_SELECTION_TOP_SURVIVORS: 0.1, GREATEST_DISTANCE_SELECTION_TOP_SURVIVORS: 0.2 };
    expect(old("GoalDistanceSelection", constants).constants).toEqual({ SELECTION_TOP_SURVIVORS: 0.1 });
    expect(old("GreatestDistanceSelection", constants).constants).toEqual({ SELECTION_TOP_SURVIVORS: 0.2 });
    expect(old("RandomSelection", constants).constants).toEqual({ SELECTION_TOP_SURVIVORS: 0.5 });
  });

  test("Simplest Brain keeps the filter it had inside when the map has a reproduction area", () => {
    expect(old("SimplestBrainSelection", {}, [{ type: "EllipseReproductionArea" }]).worldGenerationsData.selectionMethod.filter).toBe("ReproductionAreaFilter");
    expect(old("SimplestBrainSelection", {}, [{ type: "RectangleObject" }]).worldGenerationsData.selectionMethod.filter).toBe("AliveFilter");
  });

  test("the current format is not touched", () => {
    const data = { worldGenerationsData: { selectionMethod: { filter: "AliveFilter", ranking: "NoRanking" } }, constants: {} };
    expect(withFilterAndRanking(data)).toBe(data);
  });

  describe("in the overrides of the headless runner", () => {
    const run = async (overrides: SimulationOverrides) => {
      const result = await runHeadless({ base: "startup", generations: 1, seed: 1,
        overrides: { ...overrides, worldControllerData: { size: 20, stepsPerGen: 5 }, worldGenerationsData: { initialPopulation: 40, ...(overrides.worldGenerationsData as object) } } });
      return { ...result, method: result.setup.worldGenerationsData.selectionMethod, share: result.setup.constants.SELECTION_TOP_SURVIVORS };
    };
    test("an old name and its share", async () => {
      const result = await run({ worldGenerationsData: { selectionMethod: "RandomSelection" } });
      expect(result.unknownKeys).toEqual([]);
      expect(result.method).toEqual({ filter: "AliveFilter", ranking: "RandomRanking" });
      expect(result.share).toBe(0.5);
      expect(result.rows[0]).toMatchObject({ survivorCount: 20, filterPassedCount: 40, maxFitnessValue: 50 });
      expect(generationsCsv(result.rows).split("\n")[1]).toMatch(/;40$/);
    });
    test("only the ranking, over the filter of the base", async () => {
      const result = await run({ worldGenerationsData: { selectionMethod: { ranking: "GreatestDistanceRanking" } }, constants: { SELECTION_TOP_SURVIVORS: 0.1 } });
      expect(result.unknownKeys).toEqual([]);
      expect(result.method).toEqual({ filter: "ReproductionAreaFilter", ranking: "GreatestDistanceRanking" });
      expect(result.share).toBe(0.1);
    });
  });
});
