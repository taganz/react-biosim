import fs from "fs";
import path from "path";
import WorldController from "@/simulation/world/WorldController";
import migrateSavedSimulationData, { SAVE_FORMAT_VERSION } from "@/simulation/serialization/migrateSavedSimulationData";
import deserializeSimulationData, { serializeSetup, serializeSimulationData } from "@/simulation/serialization/formatters/simulationDataSerialization";
import { loadSavedWorldAndResumeRun } from "@/simulation/world/loadWorld";
import { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import { encodeGene } from "@/simulation/creature/brain/genomeEditing";
import { NeuronType } from "@/simulation/creature/brain/Neuron";

/* files of every version load through migrateSavedSimulationData() */

describe("save format migration", () => {
  let worldController: WorldController;
  let current: SavedSimulationData;

  // the current file as version 1 wrote it: no version, plantGenes as a JSON string
  function version1(changes: { worldControllerData?: object, worldGenerationsData?: object, constants?: object } = {}) {
    const { version, ...file } = current;
    return {
      ...file,
      constants: { ...file.constants, ...changes.constants },
      worldGenerationsData: { ...file.worldGenerationsData, plantGenes: JSON.stringify(file.worldGenerationsData.plantGenes), ...changes.worldGenerationsData },
      worldControllerData: { ...file.worldControllerData, ...changes.worldControllerData },
    };
  }

  beforeEach(() => {
    // WorldController schedules with window.setTimeout
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    worldController = new WorldController(TEST_SIMULATION_DATA);
    worldController.startRun(TEST_SIMULATION_DATA);
    worldController.pause();
    current = serializeSetup(worldController);
  });

  afterEach(() => {
    worldController.pause();
    jest.restoreAllMocks();
  });

  test("saved files have the current version and plantGenes as an array", () => {
    const saved = serializeSimulationData(worldController);
    expect(saved.version).toBe(SAVE_FORMAT_VERSION);
    expect(saved.worldGenerationsData.plantGenes).toEqual(TEST_SIMULATION_DATA.worldGenerationsData.plantGenes);
  });

  test("a file of the current version is not changed", () => {
    expect(migrateSavedSimulationData(current)).toBe(current);
  });

  test("a version 1 file loads like the same file saved now", () => {
    const fromOld = deserializeSimulationData(worldController, version1());
    const fromCurrent = deserializeSimulationData(worldController, current);
    expect(fromOld.worldGenerationsData.plantGenes).toEqual(TEST_SIMULATION_DATA.worldGenerationsData.plantGenes);
    expect(fromOld.worldControllerData).toEqual(fromCurrent.worldControllerData);
    expect(fromOld.constants).toEqual(fromCurrent.constants);
  });

  test("a version 1 file without plantGenes loads with none", () => {
    const old = version1();
    delete (old.worldGenerationsData as { plantGenes?: string }).plantGenes;
    expect(migrateSavedSimulationData(old).worldGenerationsData.plantGenes).toEqual([]);
  });

  test("a file from a newer version of the app is refused", () => {
    expect(() => migrateSavedSimulationData({ ...current, version: SAVE_FORMAT_VERSION + 1 })).toThrow(/newer version/);
  });

  test("JSON that is not a simulation is refused", () => {
    expect(() => migrateSavedSimulationData({ hello: 1 })).toThrow(/not a simulation file/);
    expect(() => migrateSavedSimulationData(null)).toThrow(/not a simulation file/);
  });

  test("drops ATTACK_MULTIPLE_MASS_AT_BIRTH and MASS_COST_PER_EXECUTE_ACTION from version 1 files", () => {
    const data = migrateSavedSimulationData(version1({ worldControllerData: { ATTACK_MULTIPLE_MASS_AT_BIRTH: 3, MASS_COST_PER_EXECUTE_ACTION: 0.01 } })).worldControllerData;
    expect("ATTACK_MULTIPLE_MASS_AT_BIRTH" in data).toBe(false);
    expect("MASS_COST_PER_EXECUTE_ACTION" in data).toBe(false);
    expect(data.ATTACK_MIN_PREY_MASS_FACTOR).toBe(TEST_SIMULATION_DATA.worldControllerData.ATTACK_MIN_PREY_MASS_FACTOR);
  });

  test("version 1 files without ACTION_ATTACK_OFFSET take ACTION_REPRODUCTION_OFFSET", () => {
    const data = migrateSavedSimulationData(version1({ worldControllerData: { ACTION_ATTACK_OFFSET: undefined, ACTION_REPRODUCTION_OFFSET: 0.3 } })).worldControllerData;
    expect(data.ACTION_ATTACK_OFFSET).toBe(0.3);
  });

  test("keeps ACTION_ATTACK_OFFSET when the file has it", () => {
    const data = migrateSavedSimulationData(version1({ worldControllerData: { ACTION_ATTACK_OFFSET: 0.8, ACTION_REPRODUCTION_OFFSET: 0.3 } })).worldControllerData;
    expect(data.ACTION_ATTACK_OFFSET).toBe(0.8);
  });

  test("the basal consumption per gene becomes the share of mass that costs a half-grown plant the same", () => {
    const version5 = (controller: object) => migrateSavedSimulationData({ ...current, version: 5,
      worldGenerationsData: { ...current.worldGenerationsData, initialGenomeSize: 4 },
      worldControllerData: { ...current.worldControllerData, MASS_BASAL_CONSUMPTION_PER_MASS: undefined,
        MASS_AT_BIRTH_PLANT: 1, MASS_MAX_MULTIPLE_MASS_AT_BIRT: 5, ...controller } }).worldControllerData as any;
    // two primary genes and two others: 2 × 0.01 + 2 × 0.04 = 0.1, for a plant of mass (1 + 5) / 2 = 3
    const paid = version5({ MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE: 0.04, MASS_BASAL_CONSUMPTION_PER_BRAIN_PRIMARY: 0.01 });
    expect(paid.MASS_BASAL_CONSUMPTION_PER_MASS).toBeCloseTo(0.1 / 3);
    expect(paid.MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE).toBeUndefined();
    expect(paid.MASS_BASAL_CONSUMPTION_PER_BRAIN_PRIMARY).toBeUndefined();
    const free = version5({ MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE: 0, MASS_BASAL_CONSUMPTION_PER_BRAIN_PRIMARY: 0 });
    expect(free.MASS_BASAL_CONSUMPTION_PER_MASS).toBe(0);
    // a file that already has the share keeps it
    expect(version5({ MASS_BASAL_CONSUMPTION_PER_MASS: 0.02, MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE: 0.04 }).MASS_BASAL_CONSUMPTION_PER_MASS).toBe(0.02);
  });

  test("DETECT_RADIUS_PLANTS joins DETECT_RADIUS, which keeps the larger of the two", () => {
    const constants = { ...current.constants, DETECT_RADIUS: 4 };
    expect(migrateSavedSimulationData({ ...current, constants }).constants.DETECT_RADIUS).toBe(4);
    const larger = migrateSavedSimulationData({ ...current, constants: { ...constants, DETECT_RADIUS_PLANTS: 7 } as any }).constants;
    expect(larger.DETECT_RADIUS).toBe(7);
    expect("DETECT_RADIUS_PLANTS" in larger).toBe(false);
    const smaller = migrateSavedSimulationData({ ...current, constants: { ...constants, DETECT_RADIUS_PLANTS: 3 } as any }).constants;
    expect(smaller.DETECT_RADIUS).toBe(4);
  });

  test("GREATEST_MASS_SELECTION_TOP_SURVIVORS loads as SELECTION_TOP_SURVIVORS", () => {
    const { SELECTION_TOP_SURVIVORS, ...constants } = current.constants;
    const old = migrateSavedSimulationData({ ...current, constants: { ...constants, GREATEST_MASS_SELECTION_TOP_SURVIVORS: 0.1 } as any }).constants;
    expect(old.SELECTION_TOP_SURVIVORS).toBe(0.1);
    expect("GREATEST_MASS_SELECTION_TOP_SURVIVORS" in old).toBe(false);
    const both = migrateSavedSimulationData({ ...current, constants: { ...constants, SELECTION_TOP_SURVIVORS: 0.2, GREATEST_MASS_SELECTION_TOP_SURVIVORS: 0.1 } as any }).constants;
    expect(both.SELECTION_TOP_SURVIVORS).toBe(0.2);
  });

  test("MASS_WATER_TO_MASS_PER_STEP loads as PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP", () => {
    const { PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP, ...controller } = current.worldControllerData;
    const old = migrateSavedSimulationData({ ...current, worldControllerData: { ...controller, MASS_WATER_TO_MASS_PER_STEP: 0.3 } as any });
    expect(old.worldControllerData.PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP).toBe(0.3);
    expect("MASS_WATER_TO_MASS_PER_STEP" in old.worldControllerData).toBe(false);
    const withBoth = { ...current, worldControllerData: { ...controller, MASS_WATER_TO_MASS_PER_STEP: 0.3, PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP: 0.2 } as any };
    expect(migrateSavedSimulationData(withBoth).worldControllerData.PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP).toBe(0.2);
  });

  test("an old .sim file runs with the water uptake it was saved with", () => {
    const file = JSON.parse(fs.readFileSync(path.join(__dirname, "../public/demo-scenarios/carlos.sim"), "utf8"));
    expect(migrateSavedSimulationData(file).worldControllerData.PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP).toBe(0.3);
  });

  test("drops the constants of the event logger, in files of any version", () => {
    const old = { LOG_LEVEL: 2, LOG_ENABLED: true, LOG_CREATURE_ID: 3, LOG_LOCALE_STRING: "en-US" };
    const fromVersion1 = migrateSavedSimulationData(version1({ constants: old })).constants;
    expect(["LOG_LEVEL", "LOG_ENABLED", "LOG_CREATURE_ID"].some((key) => key in fromVersion1)).toBe(false);
    expect(fromVersion1.LOG_LOCALE_STRING).toBe("en-US");
    const fromVersion2 = migrateSavedSimulationData({ ...version1({ constants: old }), version: 2 }).constants;
    expect("LOG_ENABLED" in fromVersion2).toBe(false);
    expect(fromVersion2.LOG_LOCALE_STRING).toBe("en-US");
  });

  describe("version 2: AttackPlant and AttackAnimal become Attack", () => {
    const actionGene = (sinkId: number) => (1 << 31 | 0 << 24 | 1 << 23 | sinkId << 16 | 12345) | 0;
    const neuronGene = (sinkId: number) => (1 << 31 | 0 << 24 | 0 << 23 | sinkId << 16 | 12345) | 0;
    const actionOf = (gene: number, actions: string[]) => actions[((gene >> 16) & 127) % actions.length];

    function version2(enabledActions: string[], genes: number[]) {
      return {
        ...current,
        version: 2,
        worldGenerationsData: { ...current.worldGenerationsData, enabledActions, plantGenes: genes },
        species: [{ genes, creatures: [] }],
        startGenomes: [{ genes, count: 1 }],
      };
    }

    test("genes keep driving the same action, under its new position", () => {
      const oldActions = ["MoveEast", "Reproduction", "AttackPlant", "AttackAnimal", "MoveToPrey"];
      // raw ids 8 and 9 wrap to AttackAnimal and MoveToPrey
      const genes = [0, 1, 2, 3, 4, 8, 9].map(actionGene).concat(neuronGene(3));
      const migrated = migrateSavedSimulationData(version2(oldActions, genes));
      const newActions = migrated.worldGenerationsData.enabledActions;
      expect(newActions).toEqual(["MoveEast", "Reproduction", "Attack", "MoveToPrey"]);
      for (const migratedGenes of [migrated.species![0].genes, migrated.startGenomes![0].genes, migrated.worldGenerationsData.plantGenes]) {
        expect(migratedGenes.slice(0, 7).map((gene) => actionOf(gene, newActions)))
          .toEqual(genes.slice(0, 7).map((gene) => actionOf(gene, oldActions).replace(/AttackPlant|AttackAnimal/, "Attack")));
        // the weight, the source and the genes that drive neurons do not change
        expect(migratedGenes.map((gene) => gene & 0xFFFF)).toEqual(genes.map((gene) => gene & 0xFFFF));
        expect(migratedGenes[7]).toBe(genes[7]);
      }
    });

    test("with only AttackPlant the genes are not changed", () => {
      const genes = [0, 1, 2, 5].map(actionGene);
      const migrated = migrateSavedSimulationData(version2(["MoveEast", "Reproduction", "AttackPlant"], genes));
      expect(migrated.worldGenerationsData.enabledActions).toEqual(["MoveEast", "Reproduction", "Attack"]);
      expect(migrated.species![0].genes).toEqual(genes);
    });

    test("files with the older Attack action keep their genes and get Attack back", () => {
      const genes = [0, 1, 2, 5].map(actionGene);
      const migrated = migrateSavedSimulationData(version2(["Attack", "MoveEast", "Reproduction"], genes));
      expect(migrated.worldGenerationsData.enabledActions).toEqual(["MoveEast", "Reproduction", "Attack"]);
      expect(migrated.species![0].genes).toEqual(genes);
    });

    test("carnivore settings go, AttackPlant's cost goes to Attack and the genus list is dropped", () => {
      const file = version2(["Reproduction", "AttackPlant", "AttackAnimal"], []);
      const migrated = migrateSavedSimulationData({
        ...file,
        constants: { ...file.constants, POPULATION_DEFAULT_GENUS: [
          { genus: "plant", probability: 0.5 }, { genus: "attack_plant", probability: 0.3 }, { genus: "attack_animal", probability: 0.2 },
        ] },
        worldControllerData: {
          ...file.worldControllerData,
          MASS_AT_BIRTH_ATTACK_ANIMAL: 6,
          ASSIMILATION_EFFICIENCY: { plant: { photosynthesis: 1 }, attack_plant: { prey: 0.5 }, attack_animal: { prey: 0.2 } },
          ACTION_COSTS: { Reproduction: 0.1, AttackPlant: 0.3, AttackAnimal: 0.4 },
        },
      });
      expect(migrated.version).toBe(SAVE_FORMAT_VERSION);
      expect("POPULATION_DEFAULT_GENUS" in migrated.constants).toBe(false);
      expect("MASS_AT_BIRTH_ATTACK_ANIMAL" in migrated.worldControllerData).toBe(false);
      expect(migrated.worldControllerData.ASSIMILATION_EFFICIENCY).toEqual(
        { plant: { photosynthesis: 1 }, animal_small: { prey: 0.5 }, animal_large: { prey: 0.5 } });
      expect(migrated.worldControllerData.ACTION_COSTS).toEqual({ Reproduction: 0.1, Attack: 0.3 });
    });
  });

  describe("version 3 metabolism constants", () => {
    const version3 = (controller: object) => migrateSavedSimulationData({
      ...current, version: 3, worldControllerData: { ...current.worldControllerData, ...controller },
    }).worldControllerData as any;

    test("the unused constants and the prey efficiency of plants go", () => {
      const data = version3({
        MASS_AT_BIRTH_ATTACK: 2, ACTION_REPRODUCTION_OFFSET: 0.6,
        ASSIMILATION_EFFICIENCY: { plant: { photosynthesis: 0.4, prey: 1 }, attack_plant: { photosynthesis: 0, prey: 0.3 } },
      });
      expect("MASS_AT_BIRTH_ATTACK" in data).toBe(false);
      expect("ACTION_REPRODUCTION_OFFSET" in data).toBe(false);
      expect(data.ASSIMILATION_EFFICIENCY).toEqual({ plant: { photosynthesis: 0.4 },
        animal_small: { photosynthesis: 0, prey: 0.3 }, animal_large: { photosynthesis: 0, prey: 0.3 } });
    });
  });

  describe("version 4: animals by size", () => {
    test("ATTACK_SAME_GENUS goes and the animal settings become the small and large animal ones", () => {
      const migrated = migrateSavedSimulationData({
        ...current, version: 4,
        constants: { ...current.constants, POPULATION_DEFAULT_GENUS: [
          { genus: "plant", probability: 0.7 }, { genus: "attack_plant", probability: 0.3 },
        ] },
        worldControllerData: {
          ...current.worldControllerData,
          ATTACK_SAME_GENUS: true,
          ASSIMILATION_EFFICIENCY: { plant: { photosynthesis: 0.5 }, attack_plant: { photosynthesis: 0, prey: 0.4 } },
        },
      });
      expect(migrated.version).toBe(SAVE_FORMAT_VERSION);
      expect("ATTACK_SAME_GENUS" in migrated.worldControllerData).toBe(false);
      expect(migrated.worldControllerData.ASSIMILATION_EFFICIENCY).toEqual({ plant: { photosynthesis: 0.5 },
        animal_small: { photosynthesis: 0, prey: 0.4 }, animal_large: { photosynthesis: 0, prey: 0.4 } });
      expect("POPULATION_DEFAULT_GENUS" in migrated.constants).toBe(false);
    });
  });

  test("the PRETTIFY_OUTPUT_* constants are dropped", () => {
    const migrated = migrateSavedSimulationData({
      ...current,
      constants: { ...current.constants, PRETTIFY_OUTPUT_TO_COPY: true, PRETTIFY_OUTPUT_TO_FILE: false },
    });
    expect("PRETTIFY_OUTPUT_TO_COPY" in migrated.constants).toBe(false);
    expect("PRETTIFY_OUTPUT_TO_FILE" in migrated.constants).toBe(false);
  });

  test("version 3 move costs add up to MOVE_COST_PER_MASS", () => {
    const { MOVE_COST_PER_MASS, ...controller } = current.worldControllerData;
    const data = migrateSavedSimulationData({
      ...current, version: 3, worldControllerData: { ...controller, MOVE_COST_PER_MASS_TRY: 0.2, MOVE_COST_PER_MASS_DO: 0.6 },
    }).worldControllerData as any;
    expect(data.MOVE_COST_PER_MASS).toBeCloseTo(0.8);
    expect("MOVE_COST_PER_MASS_TRY" in data).toBe(false);
    expect("MOVE_COST_PER_MASS_DO" in data).toBe(false);
  });

  test("a version 3 attack cost becomes a multiple of the animal birth mass", () => {
    const { ATTACK_COST_PER_MASS, ...controller } = current.worldControllerData;
    const data = migrateSavedSimulationData({
      ...current, version: 3,
      worldControllerData: { ...controller, MASS_AT_BIRTH_ATTACK_PLANT: 2, ATTACK_COST_PER_MASS_TRY: 0.4, ATTACK_COST_PER_MASS_DO: 0 },
    }).worldControllerData as any;
    expect(data.ATTACK_COST_PER_MASS).toBeCloseTo(0.2);
    expect("ATTACK_COST_PER_MASS_TRY" in data).toBe(false);
    expect("ATTACK_COST_PER_MASS_DO" in data).toBe(false);
  });

  test("version 3 general sensor and action costs go to every enabled sensor and action without one", () => {
    const file = {
      ...current, version: 3,
      worldGenerationsData: { ...current.worldGenerationsData, enabledSensors: ["Age", "Random"], enabledActions: ["MoveEast", "Stamina", "Reproduction"] },
      worldControllerData: {
        ...current.worldControllerData, MASS_COST_PER_SENSOR: 0.01, MASS_COST_PER_ACTION: 0.02,
        SENSOR_COSTS: { Random: 0.5 }, ACTION_COSTS: undefined,
      },
    };
    const data = migrateSavedSimulationData(file).worldControllerData as any;
    expect(data.SENSOR_COSTS).toEqual({ Age: 0.01, Random: 0.5 });
    expect(data.ACTION_COSTS).toEqual({ MoveEast: 0.02, Reproduction: 0.02 });
    expect("MASS_COST_PER_SENSOR" in data).toBe(false);
    expect("MASS_COST_PER_ACTION" in data).toBe(false);
  });

  test("version 3 general costs of 0 add nothing", () => {
    const data = migrateSavedSimulationData({
      ...current, version: 3,
      worldControllerData: { ...current.worldControllerData, MASS_COST_PER_SENSOR: 0, MASS_COST_PER_ACTION: 0, SENSOR_COSTS: {}, ACTION_COSTS: {} },
    }).worldControllerData as any;
    expect(data.SENSOR_COSTS).toEqual({});
    expect(data.ACTION_COSTS).toEqual({});
  });

  test("version 6 files with Pain drop it and their genes keep reading the same sensors", () => {
    const gene = (sourceId: number, weight: number) => encodeGene({
      sourceType: NeuronType.SENSOR, sourceId, sinkType: NeuronType.ACTION, sinkId: 0, weight,
    });
    // enabled in the version 6 table order: Age 0, TouchWest 1, Pain 2, Mass 3
    const sensors = ["Age", "TouchWest", "Pain", "Mass"];
    const genes = [gene(0, 1), gene(2, 2), gene(3, 3), gene(13, -1)];
    const file = {
      ...current,
      version: 6,
      constants: { ...current.constants, POPULATION_DEFAULT_SPECIES: [{ name: "a", genome: genes }] },
      worldGenerationsData: { ...current.worldGenerationsData, enabledSensors: sensors, plantGenes: genes },
      worldControllerData: { ...current.worldControllerData, SENSOR_COSTS: { Pain: 1, Mass: 2 } },
      startGenomes: [{ genes, count: 1 }],
    } as unknown as SavedSimulationData;
    const migrated = migrateSavedSimulationData(file);
    // the Pain gene goes; Mass moves from 3 to 2; TouchWest at 13 still decodes to 1 of 3 and is kept
    const expected = [gene(0, 1), gene(2, 3), gene(13, -1)];
    expect(migrated.version).toBe(SAVE_FORMAT_VERSION);
    expect(migrated.worldGenerationsData.enabledSensors).toEqual(["Age", "TouchWest", "Mass"]);
    expect(migrated.worldGenerationsData.plantGenes).toEqual(expected);
    expect(migrated.startGenomes?.[0].genes).toEqual(expected);
    expect(migrated.constants.POPULATION_DEFAULT_SPECIES[0].genome).toEqual(expected);
    expect(migrated.worldControllerData.SENSOR_COSTS).toEqual({ Mass: 2 });
  });

  test("version 1 files with the old Touch sensor get its four sensors, and their genes read the same values", () => {
    const gene = (sourceId: number, weight: number) => encodeGene({
      sourceType: NeuronType.SENSOR, sourceId, sinkType: NeuronType.ACTION, sinkId: 0, weight,
    });
    // the values of the old list: Age 0, Touch 1 to 4 (north, east, south, west), Pain 5, Mass 6
    const migrated = migrateSavedSimulationData(version1({ worldGenerationsData: {
      enabledSensors: ["Age", "Touch", "Pain", "Mass"],
      plantGenes: JSON.stringify([gene(0, 1), gene(1, 1), gene(4, 2), gene(5, 3), gene(6, -1)]),
    } }) as unknown as SavedSimulationData);
    expect(migrated.worldGenerationsData.enabledSensors)
      .toEqual(["Age", "TouchNorth", "TouchEast", "TouchSouth", "TouchWest", "Mass"]);
    // the Pain gene goes, and Mass moves from 6 to 5
    expect(migrated.worldGenerationsData.plantGenes).toEqual([gene(0, 1), gene(1, 1), gene(4, 2), gene(5, -1)]);
  });

  test("version 6 files drop PredatorDirection and PredatorDistance becomes PredatorProximity", () => {
    const gene = (sourceId: number, weight: number) => encodeGene({
      sourceType: NeuronType.SENSOR, sourceId, sinkType: NeuronType.ACTION, sinkId: 0, weight,
    });
    // enabled in the version 6 table order: Mass 0, PredatorDistance 1, PredatorDirection 2, Threat 3
    const sensors = ["Mass", "PredatorDistance", "PredatorDirection", "Threat"];
    const genes = [gene(0, 1), gene(1, 2), gene(2, 3), gene(3, -1)];
    const file = {
      ...current,
      version: 6,
      worldGenerationsData: { ...current.worldGenerationsData, enabledSensors: sensors, plantGenes: genes },
      worldControllerData: { ...current.worldControllerData, SENSOR_COSTS: { PredatorDistance: 1, PredatorDirection: 2 } },
    } as unknown as SavedSimulationData;
    const migrated = migrateSavedSimulationData(file);
    expect(migrated.worldGenerationsData.enabledSensors).toEqual(["Mass", "PredatorProximity", "Threat"]);
    expect(migrated.worldGenerationsData.plantGenes).toEqual([gene(0, 1), gene(1, 2), gene(2, -1)]);
    expect(migrated.worldControllerData.SENSOR_COSTS).toEqual({ PredatorProximity: 1 });
  });

  test("version 6 files with PredatorDistance only keep their genes under the new name", () => {
    const file = {
      ...current,
      version: 6,
      worldGenerationsData: { ...current.worldGenerationsData, enabledSensors: ["Age", "PredatorDistance"] },
    } as unknown as SavedSimulationData;
    const migrated = migrateSavedSimulationData(file);
    expect(migrated.worldGenerationsData.enabledSensors).toEqual(["Age", "PredatorProximity"]);
    expect(migrated.worldGenerationsData.plantGenes).toEqual(current.worldGenerationsData.plantGenes);
  });

  test("version 6 files without Pain keep their genes", () => {
    const file = { ...current, version: 6 } as SavedSimulationData;
    const migrated = migrateSavedSimulationData(file);
    expect(migrated.worldGenerationsData).toEqual(current.worldGenerationsData);
    expect(migrated.version).toBe(SAVE_FORMAT_VERSION);
  });

  // the scenarios users see first
  const publicDir = path.join(__dirname, "..", "public");
  const samples = ["", "demo-scenarios/"].flatMap((folder) =>
    fs.readdirSync(path.join(publicDir, folder))
      .filter((name) => name.endsWith(".sim"))
      .map((name) => folder + name)
  );

  test.each(samples)("public/%s loads", (name) => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const target = new WorldController(TEST_SIMULATION_DATA);
    // resumeRun() starts the loop: only the load is tested
    jest.spyOn(target as unknown as { startLoop: () => void }, "startLoop").mockImplementation(() => {});
    const sim = loadSavedWorldAndResumeRun(target, fs.readFileSync(path.join(publicDir, name), "utf8"));
    expect(Array.isArray(sim.worldGenerationsData.plantGenes)).toBe(true);
    target.pause();
  });
});
