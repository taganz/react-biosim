import WorldController from "@/simulation/world/WorldController";
import Genome from "@/simulation/creature/brain/Genome";
import { decodingFromData } from "@/simulation/creature/brain/geneTranslation";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { SensorName } from "@/simulation/creature/brain/CreatureSensors";
import { ActionName } from "@/simulation/creature/brain/CreatureActions";
import { draftKeepingBrains, draftWithMissingEnabled, enableMissing, importGenome, missingInScenario, readImportFile, readSpeciesFile, sameGeneMeaning } from "@/simulation/creature/importSpecies";
import { APP_VERSION } from "@/simulation/appVersion";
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

  test("a .sim file records the version of the app, and the import reads it", () => {
    for (const saved of [serializeSimulationData(worldController), serializeSetup(worldController), serializeGenerationStart(worldController, false)]) {
      expect(saved.appVersion).toBe(APP_VERSION);
    }
    expect(readImportFile(JSON.stringify(serializeSetup(worldController))).appVersion).toBe(APP_VERSION);
    const { appVersion: _, ...old } = serializeSetup(worldController);
    expect(readImportFile(JSON.stringify(old)).appVersion).toBeUndefined();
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

  test("reads the species of generation 1 of a setup with species of generation 1", () => {
    const species = [
      { name: "left", genome: [sensorToAction(0, 1)] },
      { name: "right", genome: [sensorToAction(1, 2), sensorToAction(2, 0)] },
    ];
    // a setup whose generation 1 is made of these species
    const saved = serializeSetup(worldController);
    const setup = { ...saved, constants: { ...saved.constants, POPULATION_DEFAULT_SPECIES: species } };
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

describe("draftKeepingBrains", () => {
  const before: { enabledSensors: SensorName[]; enabledActions: ActionName[]; maxNumberNeurons: number } = {
    enabledSensors: ["HorizontalPosition", "VerticalPosition", "Age"],
    enabledActions: ["MoveNorth", "MoveEast"],
    maxNumberNeurons: 5,
  };
  // Age -> MoveEast and VerticalPosition -> MoveNorth with the lists of before
  const draft = {
    constants: { POPULATION_DEFAULT_SPECIES: [{ name: "a", genome: [sensorToAction(2, 1), sensorToAction(1, 0)], share: 2 }] },
    worldGenerationsData: { ...before, plantGenes: [sensorToAction(2, 0)] },
  };
  const readSensor = (gene: number, data: Parameters<typeof decodingFromData>[0]) => {
    const decoding = decodingFromData(data);
    return decoding.sensors[((gene >>> 24) & 127) % decoding.sensors.length];
  };

  test("rewrites the species of generation 1 and the plant genes when a sensor is disabled", () => {
    const next = { ...draft, worldGenerationsData: { ...draft.worldGenerationsData, enabledSensors: ["HorizontalPosition" as const, "Age" as const] } };
    const result = draftKeepingBrains(draft, next);
    const [species] = result.constants.POPULATION_DEFAULT_SPECIES;
    // the VerticalPosition gene is deleted; the Age one keeps reading Age
    expect(species.genome).toHaveLength(1);
    expect(readSensor(species.genome[0], result.worldGenerationsData)).toEqual("Age");
    expect(species).toMatchObject({ name: "a", share: 2 });
    expect(readSensor(result.worldGenerationsData.plantGenes[0], result.worldGenerationsData)).toEqual("Age");
  });

  test("keeps the brains when a sensor is enabled", () => {
    const next = { ...draft, worldGenerationsData: { ...draft.worldGenerationsData, enabledSensors: ["Random" as const, ...before.enabledSensors] } };
    const result = draftKeepingBrains(draft, next);
    const genome = result.constants.POPULATION_DEFAULT_SPECIES[0].genome;
    expect(genome.map((gene) => readSensor(gene, result.worldGenerationsData))).toEqual(["Age", "VerticalPosition"]);
  });

  test("returns the same draft when the decoding does not change", () => {
    const next = { ...draft, worldGenerationsData: { ...draft.worldGenerationsData, enabledSensors: ["Age" as const, "HorizontalPosition" as const, "VerticalPosition" as const] } };
    expect(draftKeepingBrains(draft, next)).toBe(next);
  });

  // the draft after each edit, as ScenarioSettings applies them one by one
  const applySteps = <T extends typeof draft>(start: T, steps: Partial<typeof before>[]) =>
    steps.reduce((current, step) => draftKeepingBrains(current, { ...current, worldGenerationsData: { ...current.worldGenerationsData, ...step } }), start);

  test("gives back the genes of a sensor unticked and ticked again", () => {
    const result = applySteps(draft, [{ enabledSensors: ["HorizontalPosition", "Age"] }, { enabledSensors: before.enabledSensors }]);
    expect(result.constants.POPULATION_DEFAULT_SPECIES[0].genome).toEqual(draft.constants.POPULATION_DEFAULT_SPECIES[0].genome);
    expect(result.worldGenerationsData.plantGenes).toEqual(draft.worldGenerationsData.plantGenes);
  });

  test("keeps the neurons when Max neurons goes through lower values", () => {
    // internal neuron 2 -> MoveEast, with Max neurons 3
    const neuronGene = ((NeuronType.NEURON << 31) | (2 << 24) | (NeuronType.ACTION << 23) | (1 << 16) | 1234) >>> 0;
    const start = {
      constants: { POPULATION_DEFAULT_SPECIES: [{ name: "n", genome: [neuronGene], share: 1 }] },
      worldGenerationsData: { ...before, maxNumberNeurons: 3, plantGenes: [] as number[] },
    };
    // typing 12 over 3 goes through 1; the arrows go through 2
    for (const steps of [[1, 12], [2, 3]]) {
      const result = applySteps(start, steps.map((maxNumberNeurons) => ({ maxNumberNeurons })));
      const [gene] = result.constants.POPULATION_DEFAULT_SPECIES[0].genome;
      expect(((gene >>> 24) & 127) % steps[steps.length - 1]).toEqual(2);
    }
  });

  test("starts again from a genome edited in between", () => {
    const off = applySteps(draft, [{ enabledSensors: ["HorizontalPosition", "Age"] }]);
    // a species added while VerticalPosition is off: its genes are read without it
    const added = [sensorToAction(0, 0)];
    const edited = { ...off, constants: { POPULATION_DEFAULT_SPECIES: [...off.constants.POPULATION_DEFAULT_SPECIES, { name: "b", genome: added, share: 1 }] } };
    const result = applySteps(edited, [{ enabledSensors: before.enabledSensors }]);
    expect(readSensor(result.constants.POPULATION_DEFAULT_SPECIES[1].genome[0], result.worldGenerationsData)).toEqual("HorizontalPosition");
    expect(result.constants.POPULATION_DEFAULT_SPECIES[0].genome).toEqual(draft.constants.POPULATION_DEFAULT_SPECIES[0].genome);
  });
});
