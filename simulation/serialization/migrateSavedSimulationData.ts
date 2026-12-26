import { SavedSimulationData } from "./data/SavedSimulationData";
import migrateLogConstants from "@/simulation/log/migrateLogConstants";
import { startUpScenarioSimulationData as startup } from "@/simulation/startupScenario";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { RENAMED_SENSORS, SensorName } from "@/simulation/creature/brain/CreatureSensors";
import CreatureActions from "@/simulation/creature/brain/CreatureActions";
import { withFilterAndRanking } from "./legacySelection";
import { GeneDecoding, translateGenome } from "@/simulation/creature/brain/geneTranslation";

/** Version written by the serializers. Files without a version are version 1 */
export const SAVE_FORMAT_VERSION = 8;

// Population strategies that were removed: generation 1 now comes from the species of the Lab
// (Lab Species). Files that use them are no longer supported, and loading them says why.
// The old Continuous strategy built generation 1 the way Random Fixed Genera did, so it went with it.
const REMOVED_POPULATION_STRATEGIES: Record<string, string> = {
  PlantHerbivorePopulation: "Plants and Animals",
  RandomFixedGenePopulation: "Random Fixed Genera",
  ContinuousPopulation: "Continuous",
};

// Older files had a Continuous population strategy and a Continuous selection method
// instead of a simulation type. Those with the strategy are refused (above); with the selection
// method alone they load as a continuous run
const LEGACY_CONTINUOUS_SELECTION = "ContinuousSelection";
const DEFAULT_MAX_AGE = 1000;

/**
 * Brings a parsed file of any version to the current format. Every change for older files
 * is here, so the deserializers only read the current format.
 */
export default function migrateSavedSimulationData(parsed: any): SavedSimulationData {
  if (parsed === null || typeof parsed !== "object" || !parsed.worldGenerationsData || !parsed.worldControllerData) {
    throw new Error("it is not a simulation file.");
  }
  const version = parsed.version ?? 1;
  if (version > SAVE_FORMAT_VERSION) {
    throw new Error(`it was saved by a newer version of the app (format ${version}, this one reads up to ${SAVE_FORMAT_VERSION}).`);
  }
  const strategy = parsed.worldGenerationsData.populationStrategy;
  if (typeof strategy === "string" && strategy in REMOVED_POPULATION_STRATEGIES) {
    throw new Error(`its format is no longer supported: it uses the population strategy ${REMOVED_POPULATION_STRATEGIES[strategy]} `
      + `(${strategy}), which was removed in version 0.3.0. Generation 1 is now made of the species marked in the Lab, `
      + `with the Lab Species strategy.`);
  }
  // before fromVersion1, which fills in missing settings with the startup values
  const renamed = withWaterUptakeName(parsed);
  const version2 = version < 2 ? fromVersion1(renamed) : renamed;
  const version3 = version < 3 ? fromVersion2(version2) : version2;
  const version4 = version < 4 ? fromVersion3(version3) : version3;
  const version5 = version < 5 ? fromVersion4(version4) : version4;
  const version6 = version < 6 ? fromVersion5(version5) : version5;
  const version7 = version < 7 ? fromVersion6(version6) : version6;
  // version 7: the selection method was one name. Read in files of any version, like the renamed constants (below)
  const current = version < 8 ? { ...version7, version: 8 } : version7;
  // the constants of the event logger can be in files of any version
  const constants = withoutPrettifyFlags(withoutGenusList(withRenamedConstants(withOneDetectRadius(migrateLogConstants(current.constants)))));
  return withFilterAndRanking(constants === current.constants ? current : { ...current, constants });
}

// MASS_WATER_TO_MASS_PER_STEP is now PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP: only the assimilation
// efficiency of the water taken becomes mass. The new name wins if a file has both
// (in files of any version)
function withWaterUptakeName(parsed: any): any {
  if (!("MASS_WATER_TO_MASS_PER_STEP" in parsed.worldControllerData)) return parsed;
  const { MASS_WATER_TO_MASS_PER_STEP, ...controller } = parsed.worldControllerData;
  return { ...parsed, worldControllerData: { PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP: MASS_WATER_TO_MASS_PER_STEP, ...controller } };
}

// DETECT_RADIUS_PLANTS, the radius for plants, is gone: one DETECT_RADIUS detects every creature.
// Files with both keep the larger one, so no creature detects less than before (in files of any version)
export function withOneDetectRadius(constants: any): any {
  if (constants === null || typeof constants !== "object" || !("DETECT_RADIUS_PLANTS" in constants)) return constants;
  const { DETECT_RADIUS_PLANTS, ...rest } = constants;
  const radii = [rest.DETECT_RADIUS, DETECT_RADIUS_PLANTS]
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value))
    .map(Math.abs);
  return radii.length === 0 ? rest : { ...rest, DETECT_RADIUS: Math.max(...radii) };
}

// POPULATION_DEFAULT_GENUS, the genus list of the removed Random Fixed Genera strategy, is dropped
// (in files of any version)
function withoutGenusList(constants: any): any {
  if (constants === null || typeof constants !== "object" || !("POPULATION_DEFAULT_GENUS" in constants)) return constants;
  const { POPULATION_DEFAULT_GENUS, ...rest } = constants;
  return rest;
}

// PRETTIFY_OUTPUT_TO_COPY and PRETTIFY_OUTPUT_TO_FILE are dropped: saved JSON is always indented
// (in files of any version)
function withoutPrettifyFlags(constants: any): any {
  if (constants === null || typeof constants !== "object") return constants;
  if (!("PRETTIFY_OUTPUT_TO_COPY" in constants) && !("PRETTIFY_OUTPUT_TO_FILE" in constants)) return constants;
  const { PRETTIFY_OUTPUT_TO_COPY, PRETTIFY_OUTPUT_TO_FILE, ...rest } = constants;
  return rest;
}

// constants with a new name, old name -> new name. The new name wins if a file has both (in files of any version)
const RENAMED_CONSTANTS: Record<string, string> = {
  // shared by several selection methods
  GREATEST_MASS_SELECTION_TOP_SURVIVORS: "SELECTION_TOP_SURVIVORS",
};

export function withRenamedConstants(constants: any): any {
  if (constants === null || typeof constants !== "object") return constants;
  const old = Object.keys(RENAMED_CONSTANTS).filter((name) => name in constants);
  if (old.length === 0) return constants;
  const result = { ...constants };
  for (const name of old) {
    const newName = RENAMED_CONSTANTS[name];
    if (!(newName in result)) result[newName] = result[name];
    delete result[name];
  }
  return result;
}

// the Touch sensor of the files saved before June 2024 had four values, in this order and in the
// place of the table where these sensors are now
const OLD_TOUCH_SENSORS = ["TouchNorth", "TouchEast", "TouchSouth", "TouchWest"];

// Genes address the values, so with Touch replaced by its four sensors they read the same ones
// without being rewritten
function withOldTouchSensor(enabledSensors: string[] | undefined): string[] | undefined {
  if (!enabledSensors?.includes("Touch")) return enabledSensors;
  return enabledSensors.flatMap((name) => name === "Touch" ? OLD_TOUCH_SENSORS : [name]);
}

// version 1: files saved before October 2026, and hand-written scenarios.
// The oldest ones, from before metabolism and water, have no constants and no water settings,
// and keep the map objects in worldControllerData: missing settings take the startup values
function fromVersion1(parsed: any): SavedSimulationData {
  const generations = parsed.worldGenerationsData;
  const isLegacyContinuous = generations.selectionMethod === LEGACY_CONTINUOUS_SELECTION;

  // ATTACK_MULTIPLE_MASS_AT_BIRTH and MASS_COST_PER_EXECUTE_ACTION no longer exist
  const { ATTACK_MULTIPLE_MASS_AT_BIRTH, MASS_COST_PER_EXECUTE_ACTION, worldObjects, initialPopulation, waterFirstRainPerCell, ...savedController } = parsed.worldControllerData;
  const controller = { ...startup.worldControllerData, ...savedController };

  return {
    ...parsed,
    version: 2,
    constants: parsed.constants === undefined ? { ...startup.constants } : migrateLogConstants(parsed.constants),
    worldObjects: parsed.worldObjects ?? worldObjects ?? [],
    waterData: {
      ...startup.waterData,
      ...(waterFirstRainPerCell === undefined ? {} : { waterFirstRainPerCell }),
      ...parsed.waterData,
    },
    worldGenerationsData: {
      ...generations,
      enabledSensors: withOldTouchSensor(generations.enabledSensors),
      simulationType: generations.simulationType ?? (isLegacyContinuous ? "continuous" : "generational"),
      maxAge: generations.maxAge ?? DEFAULT_MAX_AGE,
      selectionMethod: generations.selectionMethod === LEGACY_CONTINUOUS_SELECTION
        ? "InsideReproductionAreaSelection" : generations.selectionMethod,
      // a JSON string in version 1, and missing in files older than the setting
      plantGenes: typeof generations.plantGenes === "string" ? JSON.parse(generations.plantGenes) : generations.plantGenes ?? [],
    },
    worldControllerData: {
      ...controller,
      // attacks used ACTION_REPRODUCTION_OFFSET
      ACTION_ATTACK_OFFSET: controller.ACTION_ATTACK_OFFSET ?? controller.ACTION_REPRODUCTION_OFFSET,
    },
  };
}

// the action table up to version 2. Genes address actions by their position in the enabled
// list, which follows this order, and wrap the id with the number of enabled actions
const VERSION_2_ACTIONS = ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward",
  "Photosynthesis", "Reproduction", "AttackPlant", "AttackAnimal", "Stamina", "MoveToPrey"];
const VERSION_3_ACTIONS = ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward",
  "Photosynthesis", "Reproduction", "Attack", "Stamina", "MoveToPrey"];
const toVersion3Action = (name: string) => name === "AttackPlant" || name === "AttackAnimal" ? "Attack" : name;

// version 2: AttackPlant and AttackAnimal did the same and are now one Attack action, and the
// carnivore genus (attack_animal) is gone: what was a carnivore is an animal (attack_plant).
// Files with the even older Attack action, which versions 1 and 2 ignored, get it back: their
// genes were made with it in the list, so they are kept as they are
function fromVersion2(parsed: any): SavedSimulationData {
  const generations = parsed.worldGenerationsData;
  const savedActions: string[] = generations.enabledActions ?? [];
  const hasAttackAction = savedActions.includes("AttackPlant") || savedActions.includes("AttackAnimal");
  const oldActions = VERSION_2_ACTIONS.filter((name) => savedActions.includes(name));
  const newNames = savedActions.map(toVersion3Action);
  const newActions = VERSION_3_ACTIONS.filter((name) => newNames.includes(name));

  // a gene that drives an action points to the same action, under its new position
  const migrateGene = (gene: number): number => {
    if (((gene >> 23) & 1) !== NeuronType.ACTION) return gene;
    const target = toVersion3Action(oldActions[((gene >> 16) & 127) % oldActions.length]);
    const newId = newActions.indexOf(target);
    if (((gene >> 16) & 127) % newActions.length === newId) return gene;
    const migrated = (gene & ~(127 << 16)) | (newId << 16);
    // genes are saved signed or unsigned: keep the sign convention of the file
    return gene < 0 ? migrated : migrated >>> 0;
  };
  const migrateGenes = (genes: number[]) => hasAttackAction ? genes.map(migrateGene) : genes;

  const { MASS_AT_BIRTH_ATTACK_ANIMAL, ...controller } = parsed.worldControllerData;
  const { attack_animal, ...efficiency } = controller.ASSIMILATION_EFFICIENCY ?? {};
  const { AttackPlant, AttackAnimal, ...actionCosts } = controller.ACTION_COSTS ?? {};
  const attackCost = AttackPlant ?? AttackAnimal;

  return {
    ...parsed,
    version: 3,
    worldGenerationsData: {
      ...generations,
      enabledActions: newActions,
      plantGenes: migrateGenes(generations.plantGenes ?? []),
    },
    worldControllerData: {
      ...controller,
      ...(controller.ASSIMILATION_EFFICIENCY === undefined ? {} : { ASSIMILATION_EFFICIENCY: efficiency }),
      ...(controller.ACTION_COSTS === undefined ? {} : {
        ACTION_COSTS: attackCost === undefined ? actionCosts : { ...actionCosts, Attack: attackCost },
      }),
    },
    species: parsed.species?.map((species: any) => ({ ...species, genes: migrateGenes(species.genes) })),
    startGenomes: parsed.startGenomes?.map((genome: any) => ({ ...genome, genes: migrateGenes(genome.genes) })),
  };
}

// version 3: metabolism constants that did nothing are gone: MASS_AT_BIRTH_ATTACK (the old
// "attack" genus), ACTION_REPRODUCTION_OFFSET and the prey efficiency of plants, which never eat.
// MOVE_COST_PER_MASS_TRY and MOVE_COST_PER_MASS_DO were always paid together: their sum is MOVE_COST_PER_MASS.
// ATTACK_COST_PER_MASS_TRY was an absolute mass: ATTACK_COST_PER_MASS is a multiple of birth mass, and only
// animals attack. ATTACK_COST_PER_MASS_DO, paid on top by a successful attack, is dropped.
// MASS_COST_PER_SENSOR and MASS_COST_PER_ACTION were the cost of the sensors and actions without one in
// SENSOR_COSTS and ACTION_COSTS: the enabled ones get it there
function fromVersion3(parsed: any): SavedSimulationData {
  const { MASS_AT_BIRTH_ATTACK, ACTION_REPRODUCTION_OFFSET, MOVE_COST_PER_MASS_TRY, MOVE_COST_PER_MASS_DO,
    ATTACK_COST_PER_MASS_TRY, ATTACK_COST_PER_MASS_DO, MASS_COST_PER_SENSOR, MASS_COST_PER_ACTION,
    ...controller } = parsed.worldControllerData;
  const generations = parsed.worldGenerationsData;
  if (MASS_COST_PER_SENSOR) {
    controller.SENSOR_COSTS = withGeneralCost(controller.SENSOR_COSTS, generations.enabledSensors, MASS_COST_PER_SENSOR);
  }
  if (MASS_COST_PER_ACTION) {
    // the Stamina gene is not a connection: it never had a cost
    const actions = (generations.enabledActions ?? []).filter((name: string) => name !== "Stamina");
    controller.ACTION_COSTS = withGeneralCost(controller.ACTION_COSTS, actions, MASS_COST_PER_ACTION);
  }
  if (ATTACK_COST_PER_MASS_TRY !== undefined) {
    const birthMass = controller.MASS_AT_BIRTH_ATTACK_PLANT;
    controller.ATTACK_COST_PER_MASS = birthMass > 0 ? ATTACK_COST_PER_MASS_TRY / birthMass : ATTACK_COST_PER_MASS_TRY;
  }
  if (MOVE_COST_PER_MASS_TRY !== undefined || MOVE_COST_PER_MASS_DO !== undefined) {
    controller.MOVE_COST_PER_MASS = (MOVE_COST_PER_MASS_TRY ?? 0) + (MOVE_COST_PER_MASS_DO ?? 0);
  }
  const efficiency = controller.ASSIMILATION_EFFICIENCY;
  if (efficiency?.plant !== undefined) {
    const { prey, ...plant } = efficiency.plant;
    controller.ASSIMILATION_EFFICIENCY = { ...efficiency, plant };
  }
  return {
    ...parsed,
    version: 4,
    worldControllerData: controller,
  };
}

// version 4: animals are small or large, by the factor of their BirthMass gene, and large animals
// eat only small ones. ATTACK_SAME_GENUS, which let animals eat other species of animals, is gone.
// The settings by genus become settings by trophic level: what applied to animals (attack_plant)
// applies to small animals, and in ASSIMILATION_EFFICIENCY to large ones too
function fromVersion4(parsed: any): SavedSimulationData {
  const { ATTACK_SAME_GENUS, ...controller } = parsed.worldControllerData;
  const efficiency = controller.ASSIMILATION_EFFICIENCY;
  if (efficiency?.attack_plant !== undefined) {
    const { attack_plant, ...rest } = efficiency;
    controller.ASSIMILATION_EFFICIENCY = { animal_small: attack_plant, animal_large: attack_plant, ...rest };
  }
  return {
    ...parsed,
    version: 5,
    worldControllerData: controller,
  };
}

// version 5: the basal consumption was a cost per gene, MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE, and
// MASS_BASAL_CONSUMPTION_PER_BRAIN_PRIMARY for the primary genes. It is now a share of the creature's
// mass, MASS_BASAL_CONSUMPTION_PER_MASS. There is no exact equivalent: the share is the one that makes
// a plant of initialGenomeSize genes (two of them primary), halfway between its birth mass and its
// maximum mass, pay what it paid before
function fromVersion5(parsed: any): SavedSimulationData {
  const { MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE, MASS_BASAL_CONSUMPTION_PER_BRAIN_PRIMARY, ...controller } = parsed.worldControllerData;
  if (controller.MASS_BASAL_CONSUMPTION_PER_MASS === undefined) {
    controller.MASS_BASAL_CONSUMPTION_PER_MASS = basalShareFromGeneCosts(MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE,
      MASS_BASAL_CONSUMPTION_PER_BRAIN_PRIMARY, parsed.worldGenerationsData.initialGenomeSize, controller);
  }
  return {
    ...parsed,
    version: 6,
    worldControllerData: controller,
  };
}

// the sensor table up to version 6. Genes address sensors by their position in the enabled list,
// which follows this order
const VERSION_6_SENSORS = ["HorizontalPosition", "VerticalPosition", "Age", "Oscillator", "Random",
  "HorizontalSpeed", "VerticalSpeed", "HorizontalBorderDistance", "VerticalBorderDistance", "BorderDistance",
  "TouchNorth", "TouchEast", "TouchSouth", "TouchWest", "Pain", "PopulationDensity", "Mass",
  "PreyDistance", "PreyNorth", "PreyEast", "PreySouth", "PreyWest", "PredatorDistance", "PredatorDirection",
  "PreyProximity", "Threat", "Radiation"];
const VERSION_6_REMOVED_SENSORS = ["Pain", "PredatorDirection"];

// version 6: the Pain sensor is gone (nothing lowered health, so it was always 0), and so is
// PredatorDirection (never computed). PredatorDistance, never computed either, is now
// PredatorProximity, in the same place. Genes address sensors by their position among the enabled
// ones, so in files that enabled a removed sensor the genes are rewritten for the list without it:
// genes that read it are deleted and the rest keep their sensor. The species of the lab (lab) keep
// their own lists, and loadLab() rewrites them
function fromVersion6(parsed: any): SavedSimulationData {
  const generations = parsed.worldGenerationsData;
  const saved: string[] = (generations.enabledSensors ?? []).map((name: string) => RENAMED_SENSORS[name] ?? name);
  const controller = parsed.worldControllerData;
  const costs = controller.SENSOR_COSTS === undefined ? undefined : Object.fromEntries(
    Object.entries(controller.SENSOR_COSTS as Record<string, number>)
      .filter(([name]) => !VERSION_6_REMOVED_SENSORS.includes(name))
      .map(([name, cost]) => [RENAMED_SENSORS[name] ?? name, cost]));
  const renamed = {
    ...parsed,
    version: 7,
    worldGenerationsData: { ...generations, enabledSensors: saved.filter((name) => !VERSION_6_REMOVED_SENSORS.includes(name)) },
    worldControllerData: costs === undefined ? controller : { ...controller, SENSOR_COSTS: costs },
  };
  if (!saved.some((name) => VERSION_6_REMOVED_SENSORS.includes(name))) return renamed;

  const actions = new CreatureActions(0);
  actions.loadFromList(generations.enabledActions ?? []);
  const oldSensors = VERSION_6_SENSORS.map((name) => RENAMED_SENSORS[name] ?? name)
    .filter((name) => saved.includes(name)) as SensorName[];
  const from: GeneDecoding = { sensors: oldSensors, actions: actions.enabledActions, maxNeurons: generations.maxNumberNeurons };
  const to: GeneDecoding = { ...from, sensors: oldSensors.filter((name) => !VERSION_6_REMOVED_SENSORS.includes(name)) };
  const migrateGenes = (genes: number[]) => translateGenome(genes, from, to).genes;

  const species = parsed.constants?.POPULATION_DEFAULT_SPECIES;
  return {
    ...renamed,
    constants: !Array.isArray(species) ? parsed.constants : {
      ...parsed.constants,
      POPULATION_DEFAULT_SPECIES: species.map((entry: any) =>
        Array.isArray(entry?.genome) ? { ...entry, genome: migrateGenes(entry.genome) } : entry),
    },
    worldGenerationsData: { ...renamed.worldGenerationsData, plantGenes: migrateGenes(generations.plantGenes ?? []) },
    species: parsed.species?.map((entry: any) => ({ ...entry, genes: migrateGenes(entry.genes) })),
    startGenomes: parsed.startGenomes?.map((genome: any) => ({ ...genome, genes: migrateGenes(genome.genes) })),
  };
}

const finiteOr = (value: unknown, fallback: number) => typeof value === "number" && Number.isFinite(value) ? value : fallback;

export function basalShareFromGeneCosts(perGene: unknown, perPrimary: unknown, genomeSize: unknown,
    controller: { MASS_AT_BIRTH_PLANT?: number, MASS_MAX_MULTIPLE_MASS_AT_BIRT?: number }): number {
  const geneCost = Math.max(0, finiteOr(perGene, 0));
  const primaryCost = Math.max(0, finiteOr(perPrimary, geneCost));
  const genes = Math.max(0, Math.round(finiteOr(genomeSize, 0)));
  const primary = Math.min(2, genes);
  const perStep = primary * primaryCost + (genes - primary) * geneCost;
  const mass = Math.max(0, finiteOr(controller.MASS_AT_BIRTH_PLANT, 0)) * (1 + Math.max(0, finiteOr(controller.MASS_MAX_MULTIPLE_MASS_AT_BIRT, 1))) / 2;
  if (perStep === 0) return 0;
  // without a mass to compare with: the startup share
  if (mass <= 0) return startup.worldControllerData.MASS_BASAL_CONSUMPTION_PER_MASS ?? 0;
  return Math.min(1, perStep / mass);
}

// the costs by name, with the general cost for every name in the list that has none
function withGeneralCost(costs: Record<string, number> | undefined, names: string[] | undefined, cost: number) {
  const result: Record<string, number> = { ...costs };
  for (const name of names ?? []) result[name] ??= cost;
  return result;
}
