import MostChildrenSelection from "@/simulation/generations/selection/MostChildrenSelection";
import PhotosynthesisSelection from "@/simulation/generations/selection/PhotosynthesisSelection";
import EnergyEfficiencySelection from "@/simulation/generations/selection/EnergyEfficiencySelection";
import HuntingEfficiencySelection from "@/simulation/generations/selection/HuntingEfficiencySelection";
import SimplestBrainSelection from "@/simulation/generations/selection/SimplestBrainSelection";
import { selectionMap, selectionMethodOptions } from "@/simulation/generations/selection/selectionMethodOptions";
import { selectionMethodFormatter } from "@/simulation/generations/selection/selectionMethodFormatter";
import { FITNESS_VALUE_TEXT, SELECTION_TEXT, fitnessText } from "@/components/i18n/engineText";

const reproductionArea = { areaType: 0 };

// a world of one row; the cells with x >= 50 are a reproduction area when the map has one
const generationsWith = (creatures: any[], share = 0.2, area = false) => ({
  worldController: { simData: { constants: { SELECTION_TOP_SURVIVORS: share } }, objects: area ? [reproductionArea] : [{}] },
  grid: { cell: (x: number) => ({ objects: area && x >= 50 ? [reproductionArea] : [] }) },
  selectableCreatures: creatures,
  currentCreatures: creatures,
} as any);
const ids = (result: { survivors: any[] }) => result.survivors.map((creature) => creature.id);
const repeat = (n: number, creature: object) => Array.from({ length: n }, (_, i) => ({ id: 100 + i, isAlive: true, ...creature }));

describe("selection methods from the counters of each creature", () => {
  test("every method is registered, saved by name and translated", () => {
    expect(selectionMethodOptions.map((option) => option.value).sort()).toEqual(Object.keys(selectionMap).sort());
    for (const Method of [MostChildrenSelection, PhotosynthesisSelection, EnergyEfficiencySelection,
      HuntingEfficiencySelection, SimplestBrainSelection]) {
      const method = new Method();
      expect(selectionMethodFormatter.deserialize(selectionMethodFormatter.serialize(method))).toEqual(method);
      expect(SELECTION_TEXT[method.name].label.en).toBe(method.prettyName);
      expect(FITNESS_VALUE_TEXT[method.name].en).toBe(method.fitnessValueName);
      expect(fitnessText(method.name)?.label.en).toBe(method.controlBarFitness.label);
    }
  });

  test.each([
    [new MostChildrenSelection(), "childrenCount"],
    [new PhotosynthesisSelection(), "waterFromPhotosynthesis"],
  ])("%o keeps the living creatures with the highest value, never those at 0", (method, field) => {
    const creatures = [0, 5, 0, 9, 2, 7, 0, 1, 3, 4].map((value, id) => ({ id, [field]: value, isAlive: id !== 3 }));
    // 3 is dead; 20% of 10 creatures is 2
    const result = method.getSurvivors(generationsWith(creatures));
    expect(ids(result)).toEqual([5, 1]);
    expect(result.fitnessMaxValue).toBe(7);
    expect(method.getSurvivors(generationsWith(repeat(5, { [field]: 0 })))).toEqual({ survivors: [], fitnessMaxValue: 0 });
  });

  describe("EnergyEfficiencySelection", () => {
    const creature = (id: number, gained: number, spent: number, isAlive = true) => ({
      id, isAlive, massAtBirth: 10, waterFromPhotosynthesis: gained, waterFromPlants: 0, waterFromAnimals: 0,
      _mass: { totalBasal: spent, totalThinking: 0, totalMoving: 0, totalAttacking: 0 },
    });
    test("ranks by mass gained per mass spent, not by mass gained", () => {
      const creatures = [creature(0, 100, 100), creature(1, 30, 10), creature(2, 0, 1), creature(3, 40, 20), creature(4, 99, 1, false)];
      const result = new EnergyEfficiencySelection().getSurvivors(generationsWith(creatures, 0.4));
      expect(ids(result)).toEqual([1, 3]);
      expect(result.fitnessMaxValue).toBeCloseTo(300);
    });
    test("adds every source and every cost of living", () => {
      const all = { ...creature(0, 4, 0), waterFromPlants: 3, waterFromAnimals: 3,
        _mass: { totalBasal: 1, totalThinking: 1, totalMoving: 1, totalAttacking: 2 } };
      expect(new EnergyEfficiencySelection().getSurvivors(generationsWith([all])).fitnessMaxValue).toBeCloseTo(200);
    });
    test("the fitness stays finite when nothing costs mass, and nobody survives without gains", () => {
      expect(new EnergyEfficiencySelection().getSurvivors(generationsWith([creature(0, 1, 0)])).fitnessMaxValue).toBeCloseTo(1000);
      expect(new EnergyEfficiencySelection().getSurvivors(generationsWith([creature(0, 0, 5)])))
        .toEqual({ survivors: [], fitnessMaxValue: 0 });
    });
  });

  describe("HuntingEfficiencySelection", () => {
    const hunter = (id: number, animalKillCount: number, attackCount: number, x = 0): any => ({
      id, isAlive: true, animalKillCount, attackCount, position: [x, 0], _attack: { canEat: (other: any) => other.isPrey } });
    test("ranks by kills per attack; those below the minimum kills come last", () => {
      const hunters = [hunter(0, 1, 1), hunter(1, 10, 20), hunter(2, 3, 4), hunter(3, 2, 9), hunter(4, 6, 8)];
      const result = new HuntingEfficiencySelection().getSurvivors(generationsWith(hunters, 1));
      // 2 and 4 are both at 75%: more kills first
      expect(ids(result)).toEqual([4, 2, 1, 3, 0]);
      expect(result.fitnessMaxValue).toBe(75);
    });
    test("without kills, the closest to a prey survives and the fitness is 0", () => {
      const generations = generationsWith([hunter(0, 0, 0, 0), hunter(1, 0, 0, 8)]);
      generations.currentCreatures = [...generations.currentCreatures, { isPrey: true, isAlive: true, position: [10, 0] }];
      const result = new HuntingEfficiencySelection().getSurvivors(generations);
      expect(ids(result)).toEqual([1]);
      expect(result.fitnessMaxValue).toBe(0);
    });
  });

  describe("SimplestBrainSelection", () => {
    const thinker = (id: number, connections: number, stamina: number, x: number) => ({
      id, isAlive: true, position: [x, 0], brain: { stamina, brain: { connections: new Array(connections) } } });
    const creatures = [thinker(0, 0, 1, 10), thinker(1, 6, 1, 60), thinker(2, 8, 0.5, 60), thinker(3, 5, 1, 70), thinker(4, 9, 1, 60)];
    test("keeps the least active brains among those inside the reproduction area", () => {
      const result = new SimplestBrainSelection().getSurvivors(generationsWith(creatures, 0.4, true));
      expect(ids(result)).toEqual([2, 3]);
      expect(result.fitnessMaxValue).toBe(4);
    });
    test("without a reproduction area every living creature is a candidate", () => {
      expect(ids(new SimplestBrainSelection().getSurvivors(generationsWith(creatures, 0.4)))).toEqual([0, 2]);
    });
    test("nobody inside the area: no survivors", () => {
      expect(new SimplestBrainSelection().getSurvivors(generationsWith([creatures[0]], 0.4, true)))
        .toEqual({ survivors: [], fitnessMaxValue: 0 });
    });
  });
});
