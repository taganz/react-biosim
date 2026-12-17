import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import { selectPopulationStrategy } from "@/simulation/generations/population/populationStrategyOptions";
import { selectSelectionMethod } from "@/simulation/generations/selection/selectionMethodOptions";
import { fixedCreaturesBySpecies } from "@/simulation/generations/population/fixedSpecies";
import RectangleSpawnArea from "@/simulation/world/areas/spawn/RectangleSpawnArea";
import Genome from "@/simulation/creature/brain/Genome";
import Creature from "@/simulation/creature/Creature";
import SelectionMethod from "@/simulation/generations/selection/SelectionMethod";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { setSeed } from "@/simulation/helpers/random";
import serializeSpecies, { deserializeSpecies } from "@/simulation/serialization/formatters/speciesSerialization";
import deserializeSimulationData, { serializeSimulationData } from "@/simulation/serialization/formatters/simulationDataSerialization";

/* The fixed species of the scenario: every generation of every strategy has its share of copies of them */

const gene = (sourceId: number, sinkId: number, weight: number) =>
  Genome.connectionToGene({ sourceType: NeuronType.SENSOR, sourceId, sinkType: NeuronType.ACTION, sinkId, weight });

const FIXED_A = [gene(5, 0, 1.5), gene(6, 1, -0.5)];
const FIXED_B = [gene(7, 1, 2.5)];
const GEN1 = [gene(0, 0, 1)];

const STRATEGIES = [
  "AsexualRandomPopulation", "AsexualZonePopulation", "DefaultSpeciesPopulation",
];

function newWorld(strategy: string, withAreas: boolean, initialPopulation = 50): WorldController {
  const generationsData = TEST_SIMULATION_DATA.worldGenerationsData;
  const simulationData: SimulationData = {
    ...TEST_SIMULATION_DATA,
    constants: {
      ...TEST_SIMULATION_DATA.constants,
      POPULATION_DEFAULT_SPECIES: [
        { name: "a", genome: FIXED_A, generation1: false, fixed: 20 },
        { name: "g", genome: GEN1 },
        { name: "b", genome: FIXED_B, share: 3, fixed: 10 },
      ],
    },
    worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 40 },
    worldGenerationsData: {
      ...generationsData,
      populationStrategy: selectPopulationStrategy(strategy),
      initialPopulation,
      enabledActions: Array.from(new Set([...generationsData.enabledActions, "Photosynthesis", "Reproduction", "Attack"])),
    },
    worldObjects: withAreas ? [new RectangleSpawnArea(0, 0, 0.5, 0.25), new RectangleSpawnArea(0.75, 0.75, 0.25, 0.25)] : [],
  };
  const worldController = new WorldController(simulationData);
  worldController.currentGen = 1;
  return worldController;
}

const startsWith = (genes: number[], genome: number[]) => genome.every((g, i) => genes[i] === g);
// the fixed copies: no parent, and the genes of a fixed species (a Stamina gene may follow them)
const fixedCopies = (creatures: Creature[], genome: number[]) =>
  creatures.filter((creature) => creature.parentId === null && startsWith(creature.brain.genome.genes, genome));

describe("fixed species", () => {
  beforeEach(() => {
    setSeed(4321);
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  // ends the generation with these survivors, whatever selection method the scenario has
  const nextGeneration = (worldController: WorldController, survivors: Creature[]) => {
    const generations = worldController.generations;
    generations.selectionMethod = {
      name: "Test", shouldResetLastCreatureIdCreatedEveryGeneration: false,
      getSurvivors: () => ({ survivors, fitnessMaxValue: 0 }),
    } as unknown as SelectionMethod;
    worldController.currentGen++;
    generations.selectionAndRepopulate();
  };

  test("percentages give counts of the whole population, scaled down above 100%", () => {
    expect(fixedCreaturesBySpecies([{ fixed: 20 }, {}, { fixed: 10 }], 10)).toEqual([2, 0, 1]);
    expect(fixedCreaturesBySpecies([{ fixed: 25 }, { fixed: -5 }], 10)).toEqual([3, 0]);
    expect(fixedCreaturesBySpecies([{ fixed: 90 }, { fixed: 90 }], 10)).toEqual([5, 5]);
    expect(fixedCreaturesBySpecies([{}, {}], 10)).toEqual([0, 0]);
  });

  describe.each(STRATEGIES)("%s", (strategy) => {
    test.each([false, true])("generation 1 and the next ones have the fixed copies (spawn areas: %s)", (withAreas) => {
      const worldController = newWorld(strategy, withAreas);
      const generations = worldController.generations;
      expect(generations.strategyPopulation).toBe(35);

      generations.populate();
      expect(fixedCopies(generations.currentCreatures, FIXED_A).length).toBe(10);
      // Lab Species also starts generation 1 with b (see the last test)
      if (strategy !== "DefaultSpeciesPopulation") expect(fixedCopies(generations.currentCreatures, FIXED_B).length).toBe(5);
      expect(generations.currentCreatures.length).toBe(50);

      // whatever the selection method keeps: here only one creature made by the strategy
      const survivor = generations.currentCreatures.find((creature) =>
        !startsWith(creature.brain.genome.genes, FIXED_A) && !startsWith(creature.brain.genome.genes, FIXED_B))!;
      const selection: SelectionMethod = {
        name: "Test", shouldResetLastCreatureIdCreatedEveryGeneration: false,
        getSurvivors: () => ({ survivors: [survivor], fitnessMaxValue: 0 }),
      } as unknown as SelectionMethod;
      generations.selectionMethod = selection;
      worldController.currentGen = 2;
      generations.selectionAndRepopulate();
      const creatures = generations.currentCreatures;
      expect(fixedCopies(creatures, FIXED_A).length).toBe(10);
      expect(fixedCopies(creatures, FIXED_B).length).toBe(5);
      expect(creatures.length).toBe(50);
      expect(creatures.filter((creature) => creature.parentId === survivor.id).length).toBe(35);
      // the fixed copies go to the spawn areas, whatever the strategy does with its own creatures
      if (withAreas) {
        expect([...fixedCopies(creatures, FIXED_A), ...fixedCopies(creatures, FIXED_B)].every((creature) => creature.spawnZone !== null)).toBe(true);
      }
    });
  });

  test("Lab Species shares the rest of generation 1 among the species marked for it", () => {
    const generations = newWorld("DefaultSpeciesPopulation", false).generations;
    generations.populate();
    const creatures = generations.currentCreatures;
    // 35 left: g (share 1) gets 9 and b (share 3) 26, besides its 5 fixed copies; a is not in generation 1
    expect(creatures.filter((creature) => startsWith(creature.brain.genome.genes, GEN1)).length).toBe(9);
    expect(creatures.filter((creature) => startsWith(creature.brain.genome.genes, FIXED_B)).length).toBe(31);
    expect(creatures.filter((creature) => startsWith(creature.brain.genome.genes, FIXED_A)).length).toBe(10);
  });

  test("fixed copies are marked, are not parents and are left out of the survival rate", () => {
    const worldController = newWorld("AsexualZonePopulation", false);
    const generations = worldController.generations;
    generations.populate();
    const creatures = generations.currentCreatures;
    expect(creatures.filter((creature) => creature.fixedCopy).length).toBe(15);
    expect(generations.lastCreatureCount).toBe(35);

    const fixedSurvivor = creatures.find((creature) => creature.fixedCopy)!;
    const survivors = creatures.filter((creature) => !creature.fixedCopy).slice(0, 7);
    nextGeneration(worldController, [fixedSurvivor, ...survivors]);
    expect(generations.lastSurvivorsCount).toBe(7);
    expect(generations.lastCreatureCount).toBe(35);
    expect(generations.lastSurvivalRate).toBeCloseTo(7 / 35);
    expect(generations.currentCreatures.some((creature) => creature.parentId === fixedSurvivor.id)).toBe(false);
    expect(generations.currentCreatures.filter((creature) => creature.fixedCopy).length).toBe(15);
    expect(generations.currentCreatures.length).toBe(50);
  });

  test("when only fixed copies survive, the generation is empty, as after an extinction", () => {
    const worldController = newWorld("AsexualZonePopulation", false);
    const generations = worldController.generations;
    generations.populate();
    nextGeneration(worldController, generations.currentCreatures.filter((creature) => creature.fixedCopy));
    expect(generations.currentCreatures.length).toBe(0);
    expect(generations.lastSurvivorsCount).toBe(0);
    expect(generations.lastSurvivalRate).toBe(0);
  });

  test("with fixed species for the whole population, every generation is only fixed copies", () => {
    const worldController = newWorld("AsexualZonePopulation", false);
    worldController.simData.constants.POPULATION_DEFAULT_SPECIES[0].fixed = 100;
    const generations = worldController.generations;
    generations.populate();
    expect(generations.strategyPopulation).toBe(0);
    nextGeneration(worldController, []);
    expect(generations.currentCreatures.length).toBe(50);
    expect(generations.currentCreatures.every((creature) => creature.fixedCopy)).toBe(true);
    expect(generations.lastSurvivalRate).toBe(0);
  });

  test("the mark of the fixed copies is saved", () => {
    const worldController = newWorld("AsexualZonePopulation", false);
    worldController.generations.populate();
    const saved = serializeSpecies(worldController);
    const loaded = deserializeSpecies(worldController, saved).flatMap((species) => species.creatures);
    expect(loaded.filter((creature) => creature.fixedCopy).length).toBe(15);
    expect(loaded.length).toBe(50);
  });

  test("a loaded file keeps the fixed copies marked, so they are not parents", () => {
    const worldController = newWorld("AsexualZonePopulation", true);
    worldController.generations.populate();
    // what Load does: a JSON round trip, the deserializer, then resumeRun() without its loop
    const target = newWorld("AsexualZonePopulation", true);
    jest.spyOn(target as unknown as { startLoop: () => void }, "startLoop").mockImplementation(() => {});
    target.resumeRun(deserializeSimulationData(target, JSON.parse(JSON.stringify(serializeSimulationData(worldController)))));
    const generations = target.generations;
    expect(generations.currentCreatures.length).toBe(50);
    expect(generations.currentCreatures.filter((creature) => creature.fixedCopy).length).toBe(15);
    expect(generations.selectableCreatures.length).toBe(35);

    // even if every creature survives, the next generation has only the 15 new fixed copies of them
    nextGeneration(target, generations.currentCreatures.slice());
    const copies = generations.currentCreatures.filter((creature) => creature.fixedCopy);
    expect(copies.length).toBe(15);
    expect(generations.currentCreatures.filter((creature) => !creature.fixedCopy
      && (startsWith(creature.brain.genome.genes, FIXED_A) || startsWith(creature.brain.genome.genes, FIXED_B))).length).toBe(0);
  });

  test("selection methods never keep fixed copies, and the survival rate of the area leaves them out", () => {
    const worldController = newWorld("AsexualZonePopulation", false);
    const generations = worldController.generations;
    generations.populate();
    expect(generations.selectableCreatures.length).toBe(35);
    // every creature inside a reproduction area: the rate is 100% of those made by the strategy
    jest.spyOn(generations.grid, "cell").mockReturnValue({ objects: [{ areaType: 0 }] } as any);
    const result = selectSelectionMethod("InsideReproductionAreaSelection").getSurvivors(generations);
    expect(result.survivors.length).toBe(35);
    expect(result.survivors.some((creature) => creature.fixedCopy)).toBe(false);
    expect(result.fitnessMaxValue).toBe(100);
  });
});
