import type WorldController from "@/simulation/world/WorldController";
import type { SimulationData } from "@/simulation/SimulationData";
import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import { applyOverrides, SimulationOverrides, withDefaultConstants } from "@/simulation/headless/runHeadless";
import deserializeSimulationData, { serializeSetup } from "@/simulation/serialization/formatters/simulationDataSerialization";
import migrateSavedSimulationData from "@/simulation/serialization/migrateSavedSimulationData";
import type { BestRule } from "./bestCreature";

/*
The scenarios of the classroom pages about evolution, which run by generations (see
GenerationsWorld.ts):

- "¿Quién sobrevive?" (/aula/seleccion): random creatures, and only those standing in the safe zone
  at the end of a generation have children (Inside Reproduction Area). The student picks where
  the zone is and how big.
- "¿Puede la evolución resolver un laberinto?" (/aula/laberinto): creatures born on the left of a
  maze, and the ones that got closest to the exit, counted along the corridors, have children
  (Goal Distance). The student picks the maze.

Each experiment is built from the startup settings with overrides, as the headless runner does, so
experiments/evolution-tune.ts runs exactly what the page runs. Every run gets a new seed unless one
is given.

Plain TypeScript, no React: the pages, the tests and the tuning script share it.
*/

/** a rectangle in fractions of the world size, as the map editor saves it */
type Box = { x: number; y: number; width: number; height: number };

const rect = (type: string, { x, y, width, height }: Box, extra: Record<string, unknown> = {}) => ({
  type,
  data: { x, y, width, height, relative: true, ...extra },
});

const WALL_COLOR = "rgb(60, 60, 60)";

/** the colours of the areas: a clear green goal, which the pages call the safe zone or the exit, and a yellow start */
export const ZONE_COLOR = "rgba(30, 160, 70, 0.3)";
export const START_COLOR = "rgba(255, 190, 0, 0.25)";
const AREA_COLORS = { reproduction: ZONE_COLOR, spawn: START_COLOR };

// ---------------------------------------------------------------------------------------------
// Experiment 1: natural selection

export type SelectionOptions = {
  /** where the safe zone is */
  zone: "left" | "right" | "corners";
  /** how big it is */
  size: "large" | "small";
  /** how often genes change from parent to child */
  mutation: "none" | "normal" | "high";
};

export const SELECTION_DEFAULT_OPTIONS: SelectionOptions = { zone: "left", size: "large", mutation: "normal" };

/**
 * mutationProbability (per gene) and geneInsertionDeletionProbability (per genome) of each option.
 * See experiments/climate-tune.ts.
 */
export const SELECTION_MUTATION: Record<SelectionOptions["mutation"], { gene: number; insertionDeletion: number }> = {
  none: { gene: 0, insertionDeletion: 0 },
  normal: { gene: 0.02, insertionDeletion: 0.01 },
  high: { gene: 0.15, insertionDeletion: 0.05 },
};

/** where the safe zone goes with the climate change: to the other side; from the corners, to the left */
export const climateChangeZone = (zone: SelectionOptions["zone"]): SelectionOptions["zone"] =>
  zone === "left" ? "right" : "left";

export const SELECTION_SIZE = 64;
export const SELECTION_POPULATION = 300;
export const SELECTION_STEPS = 100;

/**
 * The safe zone of each option, as reproduction areas. Even the small ones hold the whole
 * population, so that the survival can reach 100 %. A zone in the centre is not offered: with these
 * sensors and genome sizes it does not evolve in 150 generations.
 */
export function selectionZone({ zone, size }: SelectionOptions): { type: string; data: Record<string, unknown> }[] {
  const large = size === "large";
  if (zone === "left" || zone === "right") {
    // whole columns of the 64-cell world, so that both sides get the same
    const width = (large ? 12 : 6) / SELECTION_SIZE;
    return [rect("RectangleReproductionArea", { x: zone === "left" ? 0 : 1 - width, y: 0, width, height: 1 })];
  }
  const side = (large ? 14 : 10) / SELECTION_SIZE;
  return [
    rect("RectangleReproductionArea", { x: 0, y: 0, width: side, height: side }),
    rect("RectangleReproductionArea", { x: 1 - side, y: 0, width: side, height: side }),
    rect("RectangleReproductionArea", { x: 0, y: 1 - side, width: side, height: side }),
    rect("RectangleReproductionArea", { x: 1 - side, y: 1 - side, width: side, height: side }),
  ];
}

export function selectionOverrides(options: SelectionOptions): SimulationOverrides {
  return {
    worldObjects: selectionZone(options),
    worldControllerData: {
      size: SELECTION_SIZE,
      stepsPerGen: SELECTION_STEPS,
      restartWhen: "extinct",
    },
    worldGenerationsData: {
      simulationType: "generational",
      metabolismEnabled: false,
      populationStrategy: "AsexualRandomPopulation",
      selectionMethod: { filter: "ReproductionAreaFilter", ranking: "NoRanking" },
      initialPopulation: SELECTION_POPULATION,
      initialGenomeSize: 4,
      maxGenomeSize: 6,
      maxNumberNeurons: 1,
      mutationProbability: SELECTION_MUTATION[options.mutation].gene,
      geneInsertionDeletionProbability: SELECTION_MUTATION[options.mutation].insertionDeletion,
      enabledSensors: [
        "HorizontalPosition", "VerticalPosition", "Age", "Oscillator", "Random",
        "HorizontalBorderDistance", "VerticalBorderDistance", "BorderDistance",
      ],
      enabledActions: ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward"],
      // the colour of a creature follows its genes: a variant that spreads paints the world
      phenotypeColorMode: "genome",
    },
    constants: { colors: AREA_COLORS },
  };
}

// ---------------------------------------------------------------------------------------------
// Experiment 4: the maze

export type MazeOptions = { maze: "easy" | "medium" | "hard" };

export const MAZE_DEFAULT_OPTIONS: MazeOptions = { maze: "easy" };

export const MAZE_SIZE = 40;
export const MAZE_POPULATION = 150;
export const MAZE_STEPS = 300;

const START: Box = { x: 0, y: 0, width: 0.12, height: 1 };
const EXIT: Box = { x: 0.9, y: 0, width: 0.1, height: 1 };
const WALL = 0.04;

/** a vertical wall at x with a gap at the top or the bottom, gap a fraction of the height */
const wall = (x: number, gapAt: "top" | "bottom", gap: number) =>
  rect("RectangleObject", { x, y: gapAt === "top" ? gap : 0, width: WALL, height: 1 - gap }, { color: WALL_COLOR });

/*
Tuned with experiments/evolution-tune.ts (seeds 1-6, 150 generations): in the easy maze a few
creatures reach the exit by chance in generation 1 and half of them by generation 25; in the medium
one the first arrive within 20 generations and a fifth to a half by generation 50; the hard one gets
stuck in front of the second wall in about half of the runs, which the page tells the student.
Narrower gaps or a third wall got stuck in every run. With fewer steps the creatures that find the
way have no time to finish it, and with more creatures they jam against the first wall.
*/
export const MAZES: Record<MazeOptions["maze"], { type: string; data: Record<string, unknown> }[]> = {
  easy: [wall(0.5, "bottom", 0.3)],
  medium: [wall(0.36, "bottom", 0.4), wall(0.64, "top", 0.4)],
  hard: [wall(0.36, "bottom", 0.25), wall(0.64, "top", 0.25)],
};

export function mazeOverrides({ maze }: MazeOptions): SimulationOverrides {
  return {
    worldObjects: [rect("RectangleSpawnArea", START), ...MAZES[maze], rect("RectangleReproductionArea", EXIT)],
    worldControllerData: {
      size: MAZE_SIZE,
      stepsPerGen: MAZE_STEPS,
      restartWhen: "extinct",
    },
    worldGenerationsData: {
      simulationType: "generational",
      metabolismEnabled: false,
      populationStrategy: "AsexualZonePopulation",
      selectionMethod: { filter: "AliveFilter", ranking: "GoalDistanceRanking" },
      initialPopulation: MAZE_POPULATION,
      // a maze needs a turn, which the default 4 genes cannot express (experiments/turning-notes.md)
      initialGenomeSize: 10,
      maxGenomeSize: 16,
      maxNumberNeurons: 3,
      // small changes to a gene, which can tune a weight
      mutationMode: "singleHexDigit",
      mutationProbability: 0.05,
      geneInsertionDeletionProbability: 0.01,
      enabledSensors: [
        "HorizontalPosition", "VerticalPosition", "Age", "Oscillator", "Random",
        "HorizontalSpeed", "VerticalSpeed", "TouchNorth", "TouchEast", "TouchSouth", "TouchWest",
      ],
      enabledActions: ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward"],
      phenotypeColorMode: "genome",
    },
    constants: { SELECTION_TOP_SURVIVORS: 0.1, colors: AREA_COLORS },
  };
}

// ---------------------------------------------------------------------------------------------
// what each generation scored, measured at its last step, while its creatures are still in the world

export type SelectionScore = {
  /** % of the generation that is in the safe zone */
  survivalPercent: number;
};

export function measureSelection(worldController: WorldController): SelectionScore {
  const generations = worldController.generations;
  const creatures = generations.selectableCreatures;
  if (creatures.length === 0) return { survivalPercent: 0 };
  let inside = 0;
  for (const creature of creatures) {
    if (!creature.isAlive) continue;
    const cell = generations.grid.cell(creature.position[0], creature.position[1]);
    if (cell.objects.some((obj) => obj.areaType === 0)) inside++;
  }
  return { survivalPercent: (inside / creatures.length) * 100 };
}

export type MazeScore = {
  /** how far the best creature got: % of the way from the start to the exit */
  bestPercent: number;
  /** % of the way the average creature covered */
  averagePercent: number;
  /** creatures that reached the exit */
  arrived: number;
  /** the same, as a % of the generation */
  arrivedPercent: number;
};

export function measureMaze(worldController: WorldController): MazeScore {
  const creatures = worldController.generations.selectableCreatures;
  let best = 0;
  let total = 0;
  let arrived = 0;
  let counted = 0;
  for (const creature of creatures) {
    const start = creature.goalDistanceAtBirth;
    if (start === null || start <= 0) continue;
    const share = Math.max(0, creature.goalProgress) / start;
    counted++;
    total += share;
    if (share > best) best = share;
    if (creature.goalDistanceMin === 0) arrived++;
  }
  return {
    bestPercent: best * 100,
    averagePercent: counted ? (total / counted) * 100 : 0,
    arrived,
    arrivedPercent: creatures.length ? (arrived / creatures.length) * 100 : 0,
  };
}

/** what the maze page tells about its best creature */
export type MazeBestInfo = {
  /** % of the way from its birth cell to the exit, along the corridors */
  percent: number;
  /** it got out */
  arrived: boolean;
};

/** the best creature of the maze: the one that got closest to the exit, as the selection counts it */
export const MAZE_BEST: BestRule<MazeBestInfo> = {
  score: (creature) => creature.goalProgress,
  describe: (creature) => {
    const start = creature.goalDistanceAtBirth;
    return {
      percent: start ? (Math.max(0, creature.goalProgress) / start) * 100 : 0,
      arrived: creature.goalDistanceMin === 0,
    };
  },
};

// ---------------------------------------------------------------------------------------------
// shared

/**
 * The saved simulation of a run: the startup settings with the overrides, brought to the current
 * format as Load does. No seed unless given, so every run is different.
 */
export function evolutionBase(worldController: WorldController, overrides: SimulationOverrides, seed?: number): SavedSimulationData {
  const saved = withDefaultConstants(migrateSavedSimulationData(applyOverrides(serializeSetup(worldController), overrides)));
  const { rngState, seed: _seed, ...worldControllerData } = saved.worldControllerData;
  void rngState; void _seed;
  return {
    ...saved,
    worldControllerData: { ...worldControllerData, currentGen: 1, currentStep: 1, ...(seed !== undefined ? { seed } : {}) },
  };
}

export function evolutionSimulationData(
  worldController: WorldController, overrides: SimulationOverrides, seed?: number,
): SimulationData {
  return deserializeSimulationData(worldController, evolutionBase(worldController, overrides, seed));
}
