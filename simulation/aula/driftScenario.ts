import type WorldController from "@/simulation/world/WorldController";
import type Creature from "@/simulation/creature/Creature";
import type { SimulationOverrides } from "@/simulation/headless/runHeadless";
import { encodeGene } from "@/simulation/creature/brain/genomeEditing";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { ZONE_COLOR } from "./evolutionScenarios";

/*
The scenario of the classroom page about genetic drift, "¿Azar o selección?" (/aula/deriva): a
population that starts with four kinds of creature, a quarter each, which never mutate. Each kind has
one gene that moves it one way (west, east, north) or at random, and a colour of its own on the
world, so the student follows the four lineages.

The student picks how many creatures there are and who has children:
- "Al azar" (RandomSelection): half of them, drawn at random. The genes do nothing for survival, so
  the share of each colour changes only by chance, and sooner or later one colour is left, faster
  the smaller the population: genetic drift.
- "Zona segura" (InsideReproductionAreaSelection): those that end in the green strip on the left. The
  red ones, which go west, win every time, whatever the size: selection.

Plain TypeScript, no React: the page, the tests and the tuning script share it.
*/

export type DriftOptions = {
  /** how many creatures there are */
  population: "small" | "medium" | "large";
  /** who has children */
  selection: "random" | "zone";
};

export const DRIFT_DEFAULT_OPTIONS: DriftOptions = { population: "small", selection: "random" };

export const DRIFT_POPULATION: Record<DriftOptions["population"], number> = { small: 20, medium: 100, large: 1000 };
export const DRIFT_SIZE = 40;
export const DRIFT_STEPS = 40;
/** the width of the safe zone, in cells */
export const DRIFT_ZONE_CELLS = 8;

const SENSORS = ["Random"];
const ACTIONS = ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove"];

const gene = (action: string) => encodeGene({
  sourceType: NeuronType.SENSOR, sourceId: 0, sinkType: NeuronType.ACTION, sinkId: ACTIONS.indexOf(action), weight: 4,
});

/** the four lineages, in the order of the chart: how they move and their colour */
export const DRIFT_KINDS = [
  { key: "red", action: "MoveWest", color: "#d62828", gene: gene("MoveWest") },
  { key: "blue", action: "MoveEast", color: "#1d4ed8", gene: gene("MoveEast") },
  { key: "yellow", action: "MoveNorth", color: "#e0a100", gene: gene("MoveNorth") },
  { key: "purple", action: "RandomMove", color: "#8b3fc7", gene: gene("RandomMove") },
] as const;

export type DriftKind = (typeof DRIFT_KINDS)[number]["key"];

const OTHER_COLOR = "#555555";

/** the lineage of a creature, by its only gene; -1 if it is none of them */
export function driftKindIndex(creature: Creature): number {
  const first = creature.brain.genome.genes[0];
  return DRIFT_KINDS.findIndex((kind) => kind.gene === first);
}

/** the colour of a creature on the world: that of its lineage */
export const driftColor = (creature: Creature) => DRIFT_KINDS[driftKindIndex(creature)]?.color ?? OTHER_COLOR;

export function driftOverrides({ population, selection }: DriftOptions): SimulationOverrides {
  const zone = DRIFT_ZONE_CELLS / DRIFT_SIZE;
  return {
    worldObjects: selection === "zone"
      ? [{ type: "RectangleReproductionArea", data: { x: 0, y: 0, width: zone, height: 1, relative: true } }]
      : [],
    worldControllerData: {
      size: DRIFT_SIZE,
      stepsPerGen: DRIFT_STEPS,
      restartWhen: "extinct",
    },
    worldGenerationsData: {
      simulationType: "generational",
      metabolismEnabled: false,
      populationStrategy: "DefaultSpeciesPopulation",
      selectionMethod: selection === "zone"
        ? { filter: "ReproductionAreaFilter", ranking: "NoRanking" } : { filter: "AliveFilter", ranking: "RandomRanking" },
      initialPopulation: DRIFT_POPULATION[population],
      initialGenomeSize: 1,
      maxGenomeSize: 1,
      maxNumberNeurons: 1,
      mutationProbability: 0,
      geneInsertionDeletionProbability: 0,
      enabledSensors: SENSORS,
      enabledActions: ACTIONS,
    },
    constants: {
      SELECTION_TOP_SURVIVORS: 0.5,
      POPULATION_DEFAULT_SPECIES: DRIFT_KINDS.map((kind) => ({
        name: kind.key, genome: [kind.gene], share: 1, generation1: true, mutates: false,
      })),
      colors: { reproduction: ZONE_COLOR },
    },
  };
}

/** % of the generation of each lineage, and how many lineages are left */
export type DriftScore = Record<DriftKind, number> & { kindsLeft: number };

export function measureDrift(worldController: WorldController): DriftScore {
  const counts = DRIFT_KINDS.map(() => 0);
  let total = 0;
  for (const creature of worldController.generations.selectableCreatures) {
    if (!creature.isAlive) continue;
    const index = driftKindIndex(creature);
    if (index >= 0) counts[index]++;
    total++;
  }
  const score = { kindsLeft: counts.filter((count) => count > 0).length } as DriftScore;
  DRIFT_KINDS.forEach((kind, index) => { score[kind.key] = total ? (counts[index] / total) * 100 : 0; });
  return score;
}
