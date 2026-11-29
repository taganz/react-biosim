import WorldController from "@/simulation/world/WorldController";
import Genome from "@/simulation/creature/brain/Genome";
import { decodingFromData } from "@/simulation/creature/brain/geneTranslation";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { draftWithMissingEnabled, enableMissing, importGenome, missingInScenario, readSpeciesFile, sameGeneMeaning } from "@/simulation/creature/importSpecies";
import { serializeGenerationStart, serializeSetup, serializeSimulationData } from "@/simulation/serialization/formatters/simulationDataSerialization";
import { setupWithDefaultSpecies } from "@/simulation/serialization/genomeFile";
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

  test("a setup has no creatures but keeps its species of generation 1", () => {
    const { summary, defaultSpecies } = readSpeciesFile(JSON.stringify(serializeSetup(worldController)));
    expect(summary.totalCreatures).toEqual(0);
    expect(summary.top).toEqual([]);
    const [expected] = TEST_SIMULATION_DATA.constants.POPULATION_DEFAULT_SPECIES;
    expect(defaultSpecies.map(({ name, genome }) => ({ name, genome: genome.genes }))).toEqual([expected]);
  });

  test("reads the species of generation 1 of a setup saved by the brain editor", () => {
    const species = [
      { name: "left", genome: [sensorToAction(0, 1)] },
      { name: "right", genome: [sensorToAction(1, 2), sensorToAction(2, 0)] },
    ];
    const setup = setupWithDefaultSpecies(serializeSimulationData(worldController), species);
    const { summary, defaultSpecies } = readSpeciesFile(JSON.stringify(setup));
    expect(summary.top).toEqual([]);
    expect(defaultSpecies.map(({ name, genome }) => ({ name, genome: genome.genes }))).toEqual(species);
  });

  test("a file without species of generation 1, or with broken entries, gives an empty list or a name", () => {
    const data = serializeSetup(worldController);
    data.constants = { ...data.constants, POPULATION_DEFAULT_SPECIES: undefined };
    expect(readSpeciesFile(JSON.stringify(data)).defaultSpecies).toEqual([]);
    data.constants.POPULATION_DEFAULT_SPECIES = [{ genome: [5] }, { name: "no genome" }, null];
    const { defaultSpecies } = readSpeciesFile(JSON.stringify(data));
    expect(defaultSpecies.map(({ name, genome }) => ({ name, genes: genome.genes }))).toEqual([{ name: "Species 1", genes: [5] }]);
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

describe("missingInScenario", () => {
  const file = decodingFromData({
    enabledSensors: ["HorizontalPosition", "VerticalPosition", "Age"],
    enabledActions: ["MoveNorth", "MoveSouth", "MoveEast"],
    maxNumberNeurons: 5,
  });
  // neuron 4 -> MoveNorth
  const neuronToAction = ((NeuronType.NEURON << 31) | (4 << 24) | (NeuronType.ACTION << 23) | (0 << 16) | 1) >>> 0;

  test("lists the sensors, actions and Max neurons the genes need and the scenario lacks", () => {
    const scenario = {
      enabledSensors: ["VerticalPosition" as const],
      enabledActions: ["MoveNorth" as const, "MoveSouth" as const],
      maxNumberNeurons: 2,
    };
    // Age -> MoveEast, HorizontalPosition -> MoveNorth; VerticalPosition is not missing
    const genomes = [new Genome([sensorToAction(2, 2)]), new Genome([sensorToAction(0, 0), sensorToAction(1, 1), neuronToAction])];
    const missing = missingInScenario(genomes, file, scenario);
    expect(missing).toEqual({ sensors: ["HorizontalPosition", "Age"], actions: ["MoveEast"], maxNeurons: 5 });

    // enabling them imports every gene, keeping its connection
    const enabled = enableMissing(scenario, missing);
    expect(enabled.enabledSensors).toEqual(["VerticalPosition", "HorizontalPosition", "Age"]);
    expect(enabled.maxNumberNeurons).toEqual(5);
    expect(missingInScenario(genomes, file, enabled)).toEqual({ sensors: [], actions: [], maxNeurons: null });
    for (const genome of genomes) {
      expect(importGenome(genome, file, enabled)).toMatchObject({ removed: 0, folded: 0 });
    }
  });

  test("lacks nothing when the scenario enables more", () => {
    const scenario = {
      enabledSensors: [...file.sensors, "Random" as const],
      enabledActions: [...file.actions],
      maxNumberNeurons: 8,
    };
    const missing = missingInScenario([new Genome([sensorToAction(2, 2), neuronToAction])], file, scenario);
    expect(missing).toEqual({ sensors: [], actions: [], maxNeurons: null });
    expect(enableMissing(scenario, missing)).toEqual(scenario);
  });

  test("keeps the brains of the species already in the draft", () => {
    const scenario = { enabledSensors: ["VerticalPosition" as const, "Age" as const], enabledActions: [...file.actions], maxNumberNeurons: 5 };
    // Age -> MoveEast in the scenario: sensor 1
    const draft = { constants: { POPULATION_DEFAULT_SPECIES: [{ name: "kept", genome: [sensorToAction(1, 2)] }] }, worldGenerationsData: scenario };
    const missing = missingInScenario([new Genome([sensorToAction(0, 0)])], file, scenario);
    expect(missing.sensors).toEqual(["HorizontalPosition"]);
    const result = draftWithMissingEnabled(draft, missing);
    expect(result.worldGenerationsData.enabledSensors).toEqual(["VerticalPosition", "Age", "HorizontalPosition"]);
    // in table order Age is now the third sensor: the gene is rewritten to keep reading it
    const [gene] = result.constants.POPULATION_DEFAULT_SPECIES[0].genome;
    const decoding = decodingFromData(result.worldGenerationsData);
    expect(decoding.sensors[((gene >>> 24) & 127) % decoding.sensors.length]).toEqual("Age");
  });
});
