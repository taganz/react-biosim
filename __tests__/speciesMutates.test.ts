import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import { selectPopulationStrategy } from "@/simulation/generations/population/populationStrategyOptions";
import Genome from "@/simulation/creature/brain/Genome";
import Creature from "@/simulation/creature/Creature";
import SelectionMethod from "@/simulation/generations/selection/SelectionMethod";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { setSeed } from "@/simulation/helpers/random";
import serializeSpecies, { deserializeSpecies } from "@/simulation/serialization/formatters/speciesSerialization";
import { serializeSetup } from "@/simulation/serialization/formatters/simulationDataSerialization";
import migrateSavedSimulationData from "@/simulation/serialization/migrateSavedSimulationData";

/* A species of the scenario marked mutates: false: its lineage never mutates */

const gene = (sourceId: number, sinkId: number, weight: number) =>
  Genome.connectionToGene({ sourceType: NeuronType.SENSOR, sourceId, sinkType: NeuronType.ACTION, sinkId, weight });

const STILL = [gene(5, 0, 1.5), gene(6, 1, -0.5), gene(2, 3, 0.25)];
const FREE = [gene(0, 0, 1), gene(1, 2, -1), gene(3, 4, 2)];

function newWorld(): WorldController {
  const simulationData: SimulationData = {
    ...TEST_SIMULATION_DATA,
    constants: {
      ...TEST_SIMULATION_DATA.constants,
      POPULATION_DEFAULT_SPECIES: [
        { name: "still", genome: STILL, mutates: false },
        { name: "free", genome: FREE },
      ],
    },
    worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 40 },
    worldGenerationsData: {
      ...TEST_SIMULATION_DATA.worldGenerationsData,
      populationStrategy: selectPopulationStrategy("DefaultSpeciesPopulation"),
      initialPopulation: 40,
      // every child mutates, unless its lineage does not
      mutationProbability: 1,
      geneInsertionDeletionProbability: 1,
    },
    worldObjects: [],
  };
  const worldController = new WorldController(simulationData);
  worldController.currentGen = 1;
  return worldController;
}

const same = (creature: Creature, genome: number[]) =>
  creature.brain.genome.genes.length === genome.length && genome.every((g, i) => creature.brain.genome.genes[i] === g);

describe("species that do not mutate", () => {
  beforeEach(() => {
    setSeed(1234);
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  const nextGeneration = (worldController: WorldController, survivors: Creature[]) => {
    const generations = worldController.generations;
    generations.selectionMethod = {
      name: "Test", shouldResetLastCreatureIdCreatedEveryGeneration: false,
      getSurvivors: () => ({ survivors, fitnessMaxValue: 0 }),
    } as unknown as SelectionMethod;
    worldController.currentGen++;
    generations.selectionAndRepopulate();
  };

  test("generation 1 of Lab Species takes the mark of its species", () => {
    const generations = newWorld().generations;
    generations.populate();
    const still = generations.currentCreatures.filter((creature) => same(creature, STILL));
    const free = generations.currentCreatures.filter((creature) => same(creature, FREE));
    expect(still.length).toBe(20);
    expect(free.length).toBe(20);
    expect(still.every((creature) => !creature.mutates)).toBe(true);
    expect(free.every((creature) => creature.mutates)).toBe(true);
  });

  test("their children are exact copies and inherit the mark, for generations", () => {
    const worldController = newWorld();
    const generations = worldController.generations;
    generations.populate();
    for (let i = 0; i < 3; i++) nextGeneration(worldController, generations.currentCreatures.slice());
    const still = generations.currentCreatures.filter((creature) => !creature.mutates);
    const free = generations.currentCreatures.filter((creature) => creature.mutates);
    expect(still.length).toBeGreaterThan(0);
    expect(still.every((creature) => same(creature, STILL))).toBe(true);
    // the others mutate in every birth
    expect(free.some((creature) => !same(creature, FREE))).toBe(true);
  });

  test("a child born during the generation (Reproduction) is an exact copy too", () => {
    const generations = newWorld().generations;
    generations.populate();
    const parent = generations.currentCreatures.find((creature) => !creature.mutates)!;
    const position = generations.grid.getRandomAvailablePosition()!;
    const child = generations.newCreature(position, false, parent.brain.genome, parent);
    expect(same(child, STILL)).toBe(true);
    expect(child.mutates).toBe(false);
  });

  test("the mark is saved with each creature", () => {
    const worldController = newWorld();
    worldController.generations.populate();
    const loaded = deserializeSpecies(worldController, serializeSpecies(worldController)).flatMap((species) => species.creatures);
    expect(loaded.filter((creature) => !creature.mutates).length).toBe(20);
    expect(loaded.length).toBe(40);
  });
});

describe("removed population strategies", () => {
  beforeEach(() => {
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  test.each(["PlantHerbivorePopulation", "RandomFixedGenePopulation"])("a file with %s is refused with the reason", (strategy) => {
    const file = serializeSetup(new WorldController(TEST_SIMULATION_DATA));
    const old = { ...file, worldGenerationsData: { ...file.worldGenerationsData, populationStrategy: strategy } };
    expect(() => migrateSavedSimulationData(old)).toThrow(/no longer supported.*Lab Species/);
  });
});
