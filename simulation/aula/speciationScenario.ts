import type WorldController from "@/simulation/world/WorldController";
import type { SimulationOverrides } from "@/simulation/headless/runHeadless";
import { encodeGene } from "@/simulation/creature/brain/genomeEditing";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { START_COLOR, ZONE_COLOR } from "./evolutionScenarios";

/*
The scenario of the classroom page about speciation, "¿Cómo nace una especie?" (/aula/especies): one
species, all its creatures with the same genes, in a world split in two halves. At the end of each
generation, those in a safe zone have children (Inside Reproduction Area), with mutations.

The student picks:
- the barrier: a mountain down the middle, which nobody crosses, and the children of each half are
  born in its half (two spawn zones); or none, and the children are born anywhere (gene flow);
- the environments: the same in both halves (a safe strip at the top of each), or different (at the
  top on the left and at the bottom on the right).

What the page measures each generation: the share that reaches a safe zone, and how alike the genes of
the two halves are: the overlap of their gene frequencies (all the genes of all the creatures of each
half, and the sum over each gene of the smaller of its shares on the left and on the right), 100 % when
both halves carry the same genes in the same shares and 0 when they have none in common. A mutation in
one gene of four moves a creature a quarter of the way. With the mountain the two halves drift apart and stop
sharing genomes, faster when their environments differ; without it they stay mixed.

Plain TypeScript, no React: the page, the tests and the tuning script share it.
*/

export type SpeciationOptions = {
  barrier: "mountain" | "none";
  environments: "same" | "different";
};

export const SPECIATION_DEFAULT_OPTIONS: SpeciationOptions = { barrier: "mountain", environments: "different" };

export const SPECIATION_SIZE = 64;
export const SPECIATION_POPULATION = 400;
export const SPECIATION_STEPS = 80;
/** the height of the safe strips, in cells */
export const SPECIATION_ZONE_CELLS = 12;
/** the mountain: the two middle columns */
const MOUNTAIN_X = 31;
const MOUNTAIN_CELLS = 2;

export const MOUNTAIN_COLOR = "rgb(120, 90, 60)";

// in the order of the tables of CreatureSensors and CreatureActions, which is how genes address them
const SENSORS = ["HorizontalPosition", "VerticalPosition", "Age", "Oscillator", "Random"];
const ACTIONS = ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove"];

const gene = (sensor: string, action: string, weight: number) => encodeGene({
  sourceType: NeuronType.SENSOR, sourceId: SENSORS.indexOf(sensor),
  sinkType: NeuronType.ACTION, sinkId: ACTIONS.indexOf(action), weight,
});

/** the common ancestor: it wanders at random, and goes neither up nor down */
export const ANCESTOR_GENOME = [
  gene("Random", "RandomMove", 2),
  gene("Oscillator", "MoveEast", 0.5),
  gene("Oscillator", "MoveWest", 0.5),
  gene("Age", "RandomMove", 1),
];

const rect = (type: string, x: number, y: number, width: number, height: number, extra: Record<string, unknown> = {}) => ({
  type, data: { x: x / SPECIATION_SIZE, y: y / SPECIATION_SIZE, width: width / SPECIATION_SIZE, height: height / SPECIATION_SIZE, relative: true, ...extra },
});

export function speciationOverrides({ barrier, environments }: SpeciationOptions): SimulationOverrides {
  const half = MOUNTAIN_X;
  const rightX = MOUNTAIN_X + MOUNTAIN_CELLS;
  const rightWidth = SPECIATION_SIZE - rightX;
  const zoneY = (top: boolean) => (top ? 0 : SPECIATION_SIZE - SPECIATION_ZONE_CELLS);
  const objects = [
    rect("RectangleReproductionArea", 0, zoneY(true), half, SPECIATION_ZONE_CELLS),
    rect("RectangleReproductionArea", rightX, zoneY(environments === "same"), rightWidth, SPECIATION_ZONE_CELLS),
    ...(barrier === "mountain" ? [
      rect("RectangleSpawnArea", 0, 0, half, SPECIATION_SIZE),
      rect("RectangleSpawnArea", rightX, 0, rightWidth, SPECIATION_SIZE),
      rect("RectangleObject", MOUNTAIN_X, 0, MOUNTAIN_CELLS, SPECIATION_SIZE, { color: MOUNTAIN_COLOR }),
    ] : []),
  ];
  return {
    worldObjects: objects,
    worldControllerData: { size: SPECIATION_SIZE, stepsPerGen: SPECIATION_STEPS, restartWhen: "extinct" },
    worldGenerationsData: {
      simulationType: "generational",
      metabolismEnabled: false,
      populationStrategy: "DefaultSpeciesPopulation",
      selectionMethod: { filter: "ReproductionAreaFilter", ranking: "NoRanking" },
      initialPopulation: SPECIATION_POPULATION,
      initialGenomeSize: ANCESTOR_GENOME.length,
      maxGenomeSize: 6,
      maxNumberNeurons: 1,
      mutationProbability: 0.03,
      geneInsertionDeletionProbability: 0.01,
      enabledSensors: SENSORS,
      enabledActions: ACTIONS,
      phenotypeColorMode: "genome",
    },
    constants: {
      POPULATION_DEFAULT_SPECIES: [{ name: "ancestor", genome: ANCESTOR_GENOME, share: 1, generation1: true }],
      colors: { reproduction: ZONE_COLOR, spawn: START_COLOR },
    },
  };
}

export type SpeciationScore = {
  /** % of the generation in a safe zone */
  survivalPercent: number;
  /** % overlap of the genes of the two halves */
  sharedPercent: number;
  /** how many creatures ended on each side */
  left: number;
  right: number;
};

export function measureSpeciation(worldController: WorldController): SpeciationScore {
  const generations = worldController.generations;
  const left = new Map<string, number>();
  const right = new Map<string, number>();
  let leftCount = 0;
  let rightCount = 0;
  let leftGenes = 0;
  let rightGenes = 0;
  let inside = 0;
  const creatures = generations.selectableCreatures;
  for (const creature of creatures) {
    if (!creature.isAlive) continue;
    const [x, y] = creature.position;
    if (generations.grid.cell(x, y).objects.some((obj) => obj.areaType === 0)) inside++;
    const side = x < MOUNTAIN_X ? left : x >= MOUNTAIN_X + MOUNTAIN_CELLS ? right : null;
    if (!side) continue;
    for (const gene of creature.brain.genome.genes) {
      side.set(String(gene), (side.get(String(gene)) ?? 0) + 1);
      if (side === left) leftGenes++; else rightGenes++;
    }
    if (side === left) leftCount++; else rightCount++;
  }
  let shared = 0;
  if (leftGenes > 0 && rightGenes > 0) {
    for (const [key, count] of left) {
      shared += Math.min(count / leftGenes, (right.get(key) ?? 0) / rightGenes);
    }
  }
  return {
    survivalPercent: creatures.length ? (inside / creatures.length) * 100 : 0,
    sharedPercent: shared * 100,
    left: leftCount,
    right: rightCount,
  };
}
