import { readLocks } from "@/simulation/creature/brain/geneLocks";
import { SimulationData } from "@/simulation/SimulationData";
import { serializeSelectionMethod } from "@/simulation/generations/selection/SelectionMethod";
import { serializeObjects } from "@/simulation/serialization/formatters/objectsSerialization";

export type ScenarioSection =
  | "world"
  | "generations"
  | "networks"
  | "mutations"
  | "sensors"
  | "actions"
  | "constants";

// values are plain data, except the map objects, which are compared in their saved form
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

// worldControllerData fields edited outside the Constants section; the map and water are in World
const WORLD_CONTROLLER_KEYS: Record<string, ScenarioSection> = {
  size: "world",
  stepsPerGen: "generations",
  SENSOR_COSTS: "sensors",
  ACTION_COSTS: "actions",
};

// the species of generation 1 as the run reads them: their names and lab links do not change it
const generation1 = (data: SimulationData) =>
  ((data.constants?.POPULATION_DEFAULT_SPECIES ?? []) as { genome: number[]; share?: number; generation1?: boolean; fixed?: number; mutates?: boolean; locks?: unknown }[])
    .map(({ genome, share, generation1, fixed, mutates, locks }) => ({ genome, share, generation1, fixed, mutates, locks: readLocks(locks) }));

/**
 * The sections of the Scenario tab whose fields differ between the draft and the running
 * simulation, so a closed section can show that it holds changes that are not applied.
 */
export function getChangedSections(draft: SimulationData, applied: SimulationData): Set<ScenarioSection> {
  const changed = new Set<ScenarioSection>();
  if (draft === applied) return changed;

  const gen = draft.worldGenerationsData;
  const appliedGen = applied.worldGenerationsData;
  const genChanged = (...keys: (keyof typeof gen)[]) => keys.some((key) => !same(gen[key], appliedGen[key]));

  if (
    genChanged("initialPopulation", "metabolismEnabled", "simulationType", "maxAge") ||
    gen.populationStrategy.name !== appliedGen.populationStrategy.name ||
    !same(serializeSelectionMethod(gen.selectionMethod), serializeSelectionMethod(appliedGen.selectionMethod)) ||
    !same(generation1(draft), generation1(applied))
  ) changed.add("generations");
  if (genChanged("initialGenomeSize", "maxGenomeSize", "maxNumberNeurons")) changed.add("networks");
  if (genChanged("mutationMode", "mutationProbability", "geneInsertionDeletionProbability", "radiationHalfLife",
    "weightDriftProbability", "weightDriftStep", "speciesWeightThreshold")) changed.add("mutations");
  if (genChanged("enabledSensors")) changed.add("sensors");
  if (genChanged("enabledActions")) changed.add("actions");

  if (
    draft.worldObjects !== applied.worldObjects &&
    !same(serializeObjects(draft.worldObjects), serializeObjects(applied.worldObjects))
  ) changed.add("world");

  if (!same(draft.waterData, applied.waterData)) changed.add("world");

  // every other worldControllerData field and constant is in the Constants section
  const controller = draft.worldControllerData as unknown as Record<string, unknown>;
  const appliedController = applied.worldControllerData as unknown as Record<string, unknown>;
  for (const key of new Set([...Object.keys(controller), ...Object.keys(appliedController)])) {
    if (!same(controller[key], appliedController[key])) changed.add(WORLD_CONTROLLER_KEYS[key] ?? "constants");
  }
  const constants = draft.constants ?? {};
  const appliedConstants = applied.constants ?? {};
  for (const key of new Set([...Object.keys(constants), ...Object.keys(appliedConstants)])) {
    if (key !== "POPULATION_DEFAULT_SPECIES" && !same(constants[key], appliedConstants[key])) {
      // the constants of the selection are edited next to it
      changed.add(key.startsWith("SELECTION_") ? "generations" : "constants");
    }
  }

  return changed;
}
