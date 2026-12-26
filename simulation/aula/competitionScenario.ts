import type WorldController from "@/simulation/world/WorldController";
import type Creature from "@/simulation/creature/Creature";
import type { SimulationOverrides } from "@/simulation/headless/runHeadless";
import { encodeGene } from "@/simulation/creature/brain/genomeEditing";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { ZONE_COLOR } from "./evolutionScenarios";

/*
The scenario of the classroom page about competition, "¿Pueden vivir juntas?" (/aula/competencia):
two species, blue and orange, half each, which never mutate. At the end of each generation those on
food (a green strip, Inside Reproduction Area) have children. Only one creature fits in a cell, and
the food has room for fewer creatures than there are, so the two species compete for it.

The student picks:
- the food: the same for both (one strip on the left, which both seek), or different (the blue ones
  seek the strip on the left and the orange ones one on the right): two niches;
- who is faster: the blue ones, or neither. The faster ones reach the food first and take its cells.

With the same food and faster blue ones, the orange ones lose a little more food every generation
until they disappear: competitive exclusion (Gause). With different food each species fills its own
strip and both stay. With the same food and the same speed neither wins on merit: the shares wander by
chance, as on /aula/deriva.

Each species has a second gene, a tiny pull north (blue) or south (orange), which does next to
nothing but tells the two apart when their moving genes are the same.

Plain TypeScript, no React: the page, the tests and the tuning script share it.
*/

export type CompetitionOptions = {
  /** what they eat */
  food: "same" | "different";
  /** who is faster */
  speed: "blue" | "equal";
};

export const COMPETITION_DEFAULT_OPTIONS: CompetitionOptions = { food: "same", speed: "blue" };

/** what the page changes; experiments change it to tune the page */
export const COMPETITION_TUNING = {
  size: 40,
  population: 200,
  steps: 50,
  /** the width of each food strip, in cells */
  foodCells: 2,
  /** the weight of the moving gene of the faster species, and of the slower one */
  fast: 3.9,
  slow: 1.2,
  /** the weight of the marker gene */
  marker: 0.05,
  /** the weight of a RandomMove gene of both species, so that at the food they slide along it to a free cell */
  wander: 1,
};

const SENSORS = ["Random"];
const ACTIONS = ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove"];

const gene = (action: string, weight: number) => encodeGene({
  sourceType: NeuronType.SENSOR, sourceId: 0, sinkType: NeuronType.ACTION, sinkId: ACTIONS.indexOf(action), weight,
});

/** the two species, in the order of the chart */
export const COMPETITION_KINDS = [
  { key: "blue", color: "#1d4ed8", marker: "MoveNorth" },
  { key: "orange", color: "#e8720c", marker: "MoveSouth" },
] as const;

export type CompetitionKind = (typeof COMPETITION_KINDS)[number]["key"];

const markerGene = (index: number) => gene(COMPETITION_KINDS[index].marker, COMPETITION_TUNING.marker);

/** the genes of each species with some options */
export function competitionGenomes({ food, speed }: CompetitionOptions): number[][] {
  const t = COMPETITION_TUNING;
  const blue = [gene("MoveWest", t.fast), markerGene(0), gene("RandomMove", t.wander)];
  const orangeWeight = speed === "blue" ? t.slow : t.fast;
  const orange = [gene(food === "same" ? "MoveWest" : "MoveEast", orangeWeight), markerGene(1), gene("RandomMove", t.wander)];
  return [blue, orange];
}

/** the species of a creature, by its marker gene; -1 if neither */
export function competitionKindIndex(creature: Creature): number {
  const genes = creature.brain.genome.genes;
  return COMPETITION_KINDS.findIndex((_, index) => genes.includes(markerGene(index)));
}

const OTHER_COLOR = "#555555";

/** the colour of a creature on the world: that of its species */
export const competitionColor = (creature: Creature) =>
  COMPETITION_KINDS[competitionKindIndex(creature)]?.color ?? OTHER_COLOR;

export function competitionOverrides(options: CompetitionOptions): SimulationOverrides {
  const t = COMPETITION_TUNING;
  const width = t.foodCells / t.size;
  const strip = (x: number) => ({ type: "RectangleReproductionArea", data: { x, y: 0, width, height: 1, relative: true } });
  const [blue, orange] = competitionGenomes(options);
  return {
    worldObjects: options.food === "same" ? [strip(0)] : [strip(0), strip(1 - width)],
    worldControllerData: { size: t.size, stepsPerGen: t.steps, restartWhen: "extinct" },
    worldGenerationsData: {
      simulationType: "generational",
      metabolismEnabled: false,
      populationStrategy: "DefaultSpeciesPopulation",
      selectionMethod: { filter: "ReproductionAreaFilter", ranking: "NoRanking" },
      initialPopulation: t.population,
      initialGenomeSize: 3,
      maxGenomeSize: 3,
      maxNumberNeurons: 1,
      mutationProbability: 0,
      geneInsertionDeletionProbability: 0,
      enabledSensors: SENSORS,
      enabledActions: ACTIONS,
    },
    constants: {
      POPULATION_DEFAULT_SPECIES: [
        { name: "blue", genome: blue, share: 1, generation1: true, mutates: false },
        { name: "orange", genome: orange, share: 1, generation1: true, mutates: false },
      ],
      colors: { reproduction: ZONE_COLOR },
    },
  };
}

/** % of the generation of each species, and % of the food cells taken by each */
export type CompetitionScore = Record<CompetitionKind, number> & { blueFood: number; orangeFood: number };

export function measureCompetition(worldController: WorldController): CompetitionScore {
  const generations = worldController.generations;
  const counts = [0, 0];
  const fed = [0, 0];
  let total = 0;
  for (const creature of generations.selectableCreatures) {
    if (!creature.isAlive) continue;
    const index = competitionKindIndex(creature);
    total++;
    if (index < 0) continue;
    counts[index]++;
    const [x, y] = creature.position;
    if (generations.grid.cell(x, y).objects.some((obj) => obj.areaType === 0)) fed[index]++;
  }
  const t = COMPETITION_TUNING;
  const foodCells = t.foodCells * t.size * worldController.simData.worldObjects.filter((obj) => obj.areaType === 0).length;
  const percent = (value: number, of: number) => (of ? (value / of) * 100 : 0);
  return {
    blue: percent(counts[0], total),
    orange: percent(counts[1], total),
    blueFood: percent(fed[0], foodCells),
    orangeFood: percent(fed[1], foodCells),
  };
}
