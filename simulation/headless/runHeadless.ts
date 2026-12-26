import { CONSTANTS_DEFAULT } from "@/simulation/constantsDefault";
import type { TrophicLevel } from "@/simulation/creature/genus";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { SimulationData } from "@/simulation/SimulationData";
import { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import deserializeSimulationData, { serializeSetup } from "@/simulation/serialization/formatters/simulationDataSerialization";
import { withFilterAndRanking } from "@/simulation/serialization/legacySelection";
import { withOneDetectRadius, withRenamedConstants } from "@/simulation/serialization/migrateSavedSimulationData";
import { StopCondition, StopTracker } from "@/simulation/headless/stopCondition";

/*
 * Runs a simulation without the browser, as fast as the CPU allows.
 * Used by scripts/sim.ts (npm run sim); it does no file access itself.
 */

/** Partial SavedSimulationData: each value replaces the one of the base, objects are merged key by key */
export type SimulationOverrides = { [key: string]: unknown };

export type HeadlessOptions = {
  /** "startup" (the settings the app opens with) or the contents of a .sim file */
  base: "startup" | SavedSimulationData;
  /** continue a saved run (its creatures or start genomes) instead of starting from generation 1 */
  resume?: boolean;
  /** generations to complete */
  generations: number;
  overrides?: SimulationOverrides;
  /** seed of the random generator; on resume it replaces the saved random state. Missing: the base's seed, or a random one */
  seed?: number;
  /** record the log of species and creatures (Simulation → Log) from the first generation, at the
   *  end of every generation. The LOG_* constants of the base say which files */
  log?: boolean;
  /** stop when the population dies out more than this many times (default 5) */
  maxRestarts?: number;
  /** stop after this many seconds (default: no limit) */
  maxSeconds?: number;
  /** stop when a metric reaches a target or stops improving (see stopCondition.ts) */
  stopWhen?: StopCondition;
  /** aborting it stops the run at the next step, with status "stopped" */
  signal?: AbortSignal;
  onGeneration?: (row: GenerationRow) => void;
};

export type GenerationRow = {
  /** 0, then 1 more each time the population died out and the run restarted from generation 1 */
  run: number;
  generation: number;
  startingPopulation: number;
  survivorCount: number;
  births: number;
  deaths: number;
  maxFitnessValue: number;
  /** creatures that passed the filter of the selection method; 0 in continuous runs */
  filterPassedCount: number;
  durationMs: number;
  /** population at the start of the next generation, and by trophic level */
  nextPopulation: number;
  nextPlants: number;
  nextAnimalsSmall: number;
  nextAnimalsLarge: number;
  /** genus "unknown": brains without the genus-defining actions */
  nextUnknown: number;
};

export type HeadlessStatus = "completed" | "extinct" | "timeout" | "reached" | "stalled" | "stopped";

export type HeadlessResult = {
  status: HeadlessStatus;
  worldController: WorldController;
  /** the settings and map the run started with, loadable in the app */
  setup: SavedSimulationData;
  rows: GenerationRow[];
  /** with stopWhen: the metric's tracking at the end */
  stopTracker?: StopTracker;
  restarts: number;
  seconds: number;
  /** override keys that do not exist in the base: probably typos */
  unknownKeys: string[];
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Copy of target with overrides applied: plain objects are merged, everything else is replaced */
export function applyOverrides<T>(target: T, overrides: SimulationOverrides, unknownKeys: string[] = [], path = ""): T {
  const result: Record<string, unknown> = { ...(target as Record<string, unknown>) };
  for (const [key, value] of Object.entries(overrides)) {
    const keyPath = path ? `${path}.${key}` : key;
    if (!(key in result)) unknownKeys.push(keyPath);
    result[key] = isPlainObject(value) && isPlainObject(result[key])
      ? applyOverrides(result[key], value, unknownKeys, keyPath)
      : value;
  }
  return result as T;
}

/**
 * A saved file with the constants it lacks taken from the defaults, as a base for a new run: older
 * files lack newer constants. The classroom page uses it too.
 */
export function withDefaultConstants(base: SavedSimulationData): SavedSimulationData {
  // the share of an old selection method becomes SELECTION_TOP_SURVIVORS before its default fills it
  const renamed = withFilterAndRanking({ ...base, constants: withRenamedConstants(withOneDetectRadius(base.constants)) });
  return { ...renamed, constants: { ...CONSTANTS_DEFAULT, ...renamed.constants } };
}

export function runHeadless(options: HeadlessOptions): Promise<HeadlessResult> {
  // WorldController schedules its loop with window.setTimeout
  // not `typeof window`: Next.js replaces it with "object" in browser code, workers included
  if (!("window" in globalThis)) (globalThis as Record<string, unknown>).window = globalThis;

  const worldController = new WorldController(startUpScenarioSimulationData);
  // the base as a saved file, so a .sim file and the built-in bases go through the same path as loading in the app
  const saved: SavedSimulationData = typeof options.base === "object"
    ? withDefaultConstants(options.base)
    : serializeSetup(worldController);

  const unknownKeys: string[] = [];
  // an override with the old name of a renamed constant or of a selection method sets the new one
  const overrides = options.overrides ?? {};
  const renamedOverrides = withFilterAndRanking(isPlainObject(overrides.constants)
    ? { ...overrides, constants: withRenamedConstants(overrides.constants) } : overrides,
    saved.worldGenerationsData.selectionMethod.ranking);
  const merged = applyOverrides(saved, renamedOverrides, unknownKeys);
  // the base has one radius already (above); an override of the old DETECT_RADIUS_PLANTS joins
  // DETECT_RADIUS too: the larger one counts
  merged.constants = withOneDetectRadius(merged.constants);
  // no pauses and few redraw events: nothing is drawn
  merged.worldControllerData = { ...merged.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
  if (options.seed !== undefined) {
    const { rngState, ...worldControllerData } = merged.worldControllerData;
    merged.worldControllerData = { ...worldControllerData, seed: options.seed };
  }
  const sim = deserializeSimulationData(worldController, merged);

  const maxRestarts = options.maxRestarts ?? 5;
  const rows: GenerationRow[] = [];
  let run = 0;
  let generationsDone = 0;
  let setup: SavedSimulationData | undefined;
  let stopReason: HeadlessStatus | undefined;
  const startTime = performance.now();
  const stopTracker = options.stopWhen ? new StopTracker(options.stopWhen) : undefined;

  return new Promise((resolve) => {
    const finish = (status: HeadlessStatus) => {
      worldController.pause();
      clearTimeout(timeoutId);
      resolve({
        status, worldController, setup: setup!, rows, stopTracker, restarts: run,
        seconds: (performance.now() - startTime) / 1000, unknownKeys,
      });
    };

    // nobody is watching the world: restart at once after an extinction
    worldController.restartDelay = 0;

    const timeoutId = options.maxSeconds
      ? setTimeout(() => finish("timeout"), options.maxSeconds * 1000)
      : undefined;

    const events = worldController.events;
    events.addEventListener(WorldEvents.initializeWorld, () => {
      // the first one is the start below, before any step; later ones are restarts after the population died out
      if (!setup) {
        // with the seed this run used, so loading the setup repeats the run
        setup = serializeSetup(worldController);
        setup.worldControllerData.seed = worldController.seed;
        // record from this generation on (a resumed run is not at generation 1)
        if (options.log) worldController.simulationLog.startRecording();
        return;
      }
      // the same recording goes on after a restart; its rows start again at generation 1
      if (options.log) worldController.simulationLog.resumeRecording();
      run++;
      generationsDone = 0;
      if (run > maxRestarts) stopReason = "extinct";
    });
    // startRun() starts the loop after initializeWorld, so a stop is applied at the next step
    events.addEventListener(WorldEvents.startStep, () => {
      if (options.signal?.aborted) finish("stopped");
      else if (stopReason) finish(stopReason);
    });
    events.addEventListener(WorldEvents.endGeneration, () => {
      const registry = worldController.generationRegistry.generations;
      const last = registry[registry.length - 1];
      const creatures = worldController.generations.currentCreatures;
      const countLevel = (level: TrophicLevel) => creatures.filter((creature) => creature.trophicLevel === level).length;
      const row: GenerationRow = {
        run,
        generation: last.generation,
        startingPopulation: last.startingPopulation,
        survivorCount: last.survivorCount,
        births: last.births ?? 0,
        deaths: last.deaths ?? 0,
        maxFitnessValue: last.maxFitnessValue,
        filterPassedCount: last.filterPassedCount ?? 0,
        durationMs: worldController.lastGenerationDuration,
        nextPopulation: creatures.length,
        nextPlants: countLevel("plant"),
        nextAnimalsSmall: countLevel("animal_small"),
        nextAnimalsLarge: countLevel("animal_large"),
        nextUnknown: countLevel("unknown"),
      };
      rows.push(row);
      options.onGeneration?.(row);
      generationsDone++;
      const outcome = stopTracker?.add(row);
      if (outcome) finish(outcome);
      else if (generationsDone >= options.generations) finish("completed");
    });

    const hasCreatures = sim.startGenomes !== undefined || sim.species !== undefined;
    if (options.resume && hasCreatures) {
      if (sim.startGenomes) {
        worldController.startGeneration(sim);
      } else {
        worldController.resumeRun(sim);
      }
    } else {
      worldController.startRun(sim);
    }
  });
}
