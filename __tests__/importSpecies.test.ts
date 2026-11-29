import WorldController from "@/simulation/world/WorldController";
import Genome from "@/simulation/creature/brain/Genome";
import { decodingFromData } from "@/simulation/creature/brain/geneTranslation";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { importGenome, readSpeciesFile, sameGeneMeaning } from "@/simulation/creature/importSpecies";
import { serializeGenerationStart, serializeSetup, serializeSimulationData } from "@/simulation/serialization/formatters/simulationDataSerialization";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";

// a connection from a sensor to an action, with the ids of the lists of a decoding
const sensorToAction = (sensorId: number, actionId: number, weight = 1234) =>
  ((NeuronType.SENSOR << 31) | (sensorId << 24) | (NeuronType.ACTION << 23) | (actionId << 16) | weight) >>> 0;

describe("readSpeciesFile", () => {
  let worldController: WorldController;

  beforeEach(() => {
    // WorldController schedules with window.setTimeout
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    worldController = new WorldController(TEST_SIMULATION_DATA);
    worldController.startRun(TEST_SIMULATION_DATA);
    worldController.pause();
  });

  afterEach(() => {
    worldController.pause();
    jest.restoreAllMocks();
  });

  test("reads the species of a file saved during a generation", () => {
    const text = JSON.stringify(serializeSimulationData(worldController));
    const { summary, decoding } = readSpeciesFile(text);
    expect(summary.totalCreatures).toEqual(worldController.generations.currentCreatures.length);
    expect(summary.totalSpecies).toBeGreaterThan(0);
    expect(summary.top.length).toEqual(Math.min(summary.totalSpecies, 50));
    expect(decoding).toEqual(decodingFromData(TEST_SIMULATION_DATA.worldGenerationsData));
  });

  test("reads the genomes of a file saved at the start of a generation", () => {
    const text = JSON.stringify(serializeGenerationStart(worldController, false));
    const { summary } = readSpeciesFile(text);
    expect(summary.totalCreatures).toEqual(worldController.generations.startGenomes.length);
  });

  test("a setup has no species", () => {
    const { summary } = readSpeciesFile(JSON.stringify(serializeSetup(worldController)));
    expect(summary.totalCreatures).toEqual(0);
    expect(summary.top).toEqual([]);
  });

  test("keeps the species with most creatures and counts the rest", () => {
    const text = JSON.stringify(serializeSimulationData(worldController));
    const { summary } = readSpeciesFile(text, 2);
    expect(summary.top.length).toBeLessThanOrEqual(2);
    expect(summary.top.reduce((sum, s) => sum + s.creatures, 0) + summary.rest.creatures).toEqual(summary.totalCreatures);
  });

  test("rejects what is not a simulation file", () => {
    expect(() => readSpeciesFile("not json")).toThrow(SyntaxError);
    expect(() => readSpeciesFile("{}")).toThrow("it is not a simulation file.");
  });
});

describe("importGenome", () => {
  const file = decodingFromData({
    enabledSensors: ["HorizontalPosition", "VerticalPosition", "Age"],
    enabledActions: ["MoveNorth", "MoveSouth", "MoveEast"],
    maxNumberNeurons: 5,
  });

  test("keeps the genes when the scenario has the same sensors and actions", () => {
    const genes = [sensorToAction(2, 1)];
    const scenario = { enabledSensors: [...file.sensors], enabledActions: [...file.actions], maxNumberNeurons: 5 };
    expect(sameGeneMeaning(file, scenario)).toBe(true);
    expect(importGenome(new Genome(genes), file, scenario)).toEqual({ genes, removed: 0, folded: 0 });
  });

  test("rewrites the ids for the sensors and actions of the scenario", () => {
    // Age -> MoveSouth in the file (2 -> 1); in the scenario Age is sensor 1 and MoveSouth action 0
    const scenario = {
      enabledSensors: ["VerticalPosition" as const, "Age" as const],
      enabledActions: ["MoveSouth" as const, "MoveEast" as const],
      maxNumberNeurons: 5,
    };
    expect(sameGeneMeaning(file, scenario)).toBe(false);
    const imported = importGenome(new Genome([sensorToAction(2, 1), sensorToAction(0, 1)]), file, scenario);
    // HorizontalPosition is not enabled in the scenario, so its gene is deleted
    expect(imported.removed).toEqual(1);
    expect(imported.genes.length).toEqual(1);
    // ids are read modulo the size of the list
    const [gene] = imported.genes;
    expect(((gene >>> 24) & 127) % 2).toEqual(1);
    expect(((gene >>> 16) & 127) % 2).toEqual(0);
    expect(gene & 0xffff).toEqual(1234);
  });
});
