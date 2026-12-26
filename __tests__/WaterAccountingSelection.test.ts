import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { basicPlant, fromLabSpecies } from "@/simulation/lab/labSpecies";
import { decodingFromData } from "@/simulation/creature/brain/geneTranslation";
import { ActionName } from "@/simulation/creature/brain/CreatureActions";
import { selectPopulationStrategy } from "@/simulation/generations/population/populationStrategyOptions";
import { selectionMethodOf } from "@/simulation/generations/selection/SelectionMethod";

/* with metabolism, the water in creatures must match their mass across generations,
   also with selection methods that do not reset the world water (Reproduction) */

describe("water accounting across generations", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    // WorldController schedules with window.setTimeout
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test.each([
    ["AsexualRandomPopulation", "BornFilter", "NoRanking"],
    ["AsexualRandomPopulation", "AliveFilter", "GreatestMassRanking"],
    ["DefaultSpeciesPopulation", "BornFilter", "NoRanking"],
    ["AsexualRandomPopulation", "BornFilter", "PhotosynthesisRanking"],
  ])("%s with %s and %s", (strategy, filter, ranking) => {
    const generationsData = {
      ...startUpScenarioSimulationData.worldGenerationsData,
      enabledActions: Array.from(new Set([...startUpScenarioSimulationData.worldGenerationsData.enabledActions,
        "Photosynthesis", "Reproduction", "Attack", "Stamina"])) as ActionName[],
    };
    // plants for Lab Species, half of them without mutation
    const plant = fromLabSpecies(basicPlant({ id: "p", name: "plant", source: "test" }), decodingFromData(generationsData)).genes;
    const simulationData: SimulationData = {
      ...startUpScenarioSimulationData,
      worldObjects: [],
      constants: { ...startUpScenarioSimulationData.constants, POPULATION_DEFAULT_SPECIES: [
        { name: "plant", genome: plant },
        { name: "fixed plant", genome: plant, mutates: false },
      ] },
      worldControllerData: { ...startUpScenarioSimulationData.worldControllerData, size: 30, stepsPerGen: 50 },
      worldGenerationsData: {
        ...generationsData,
        initialPopulation: 200,
        metabolismEnabled: true,
        populationStrategy: selectPopulationStrategy(strategy),
        selectionMethod: selectionMethodOf(filter, ranking),
      },
    };
    const worldController = new WorldController(simulationData);
    worldController.startRun(simulationData);
    worldController.pause();

    for (let i = 0; i < 500; i++) {
      (worldController as any).runStep();
      const mass = worldController.generations.currentCreatures
        .filter((creature) => creature.isAlive)
        .reduce((total, creature) => total + creature.mass, 0);
      expect(worldController.worldWater.waterInCreatures).toBeCloseTo(mass, 6);
    }
    worldController.pause();
  });
});
