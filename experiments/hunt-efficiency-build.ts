/*
 * Builds experiments/hunt-efficiency.json, a generational headless config with metabolism in which
 * hunters evolve, selected by their hunting efficiency (animals killed / attacks).
 *
 *   npx tsx experiments/hunt-efficiency-build.ts
 *   npm run sim -- experiments/hunt-efficiency.json --generations 300 --seed 1
 *
 * FLEE, PREY_RADIUS and CHASE can be given as environment variables (see below). Results, and why
 * hunt.json dies out with metabolism, are in experiments/hunt-efficiency-notes.md.
 *
 * - 600 creatures a generation in a 60 x 60 world, 300 steps. Three levels, as each animal eats one kind of prey:
 *   - Planta (432) and Herbívoro (144): fixed species, the same copies every generation, never parents.
 *     Plants grow all over the map. The prey go to the closest plant and eat it, and flee the closest
 *     hunter when they see it, within PREY_RADIUS cells.
 *   - Cazador (24): the ones that evolve, born on the left edge. Generation 1 goes to the closest prey
 *     (CHASE) and attacks what it can reach in most steps, also when it is full.
 *     Attack and BirthMass are locked: without them it would not be a large animal, the only one that
 *     eats animals.
 * - A creature holds at most 1.5 times its birth mass, so a hunter is full after 2 prey or so. A bite
 *   takes only what fits, so a full hunter that attacks leaves its prey alive: that is what
 *   efficiency measures. With twice the birth mass, 80 to 100 % of the attacks killed and little was left to select.
 * - The costs are low, so that part of the pack is alive at the last step of every generation.
 */
import fs from "node:fs";
import path from "node:path";

// in the order of the data tables of CreatureSensors / CreatureActions: genes address the
// position in the enabled list, which follows that order
const SENSORS = ["HorizontalPosition", "VerticalPosition", "Age", "Oscillator", "Random",
  "HorizontalBorderDistance", "VerticalBorderDistance", "Mass",
  "PreyNorth", "PreyEast", "PreySouth", "PreyWest", "PreyProximity",
  "PredatorNorth", "PredatorEast", "PredatorSouth", "PredatorWest"];
const ACTIONS = ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward",
  "Photosynthesis", "Attack", "BirthMass", "DetectRadius"];

// a gene from a sensor to an action (see docs/reference/sensors-and-actions.md#gene-encoding);
// the weight is kept in its 16 bits, as encodeGene() does
function gene(sensor: string, action: string, weight: number): number {
  const sensorId = SENSORS.indexOf(sensor);
  const actionId = ACTIONS.indexOf(action);
  if (sensorId < 0 || actionId < 0) throw new Error(`unknown ${sensor} or ${action}`);
  const w = Math.min(4 - 1 / 8192, Math.max(-4, weight));
  return ((1 << 31) | (sensorId << 24) | (1 << 23) | (actionId << 16) | (Math.round((w + 4) * 8192) & 65535)) | 0;
}

// how hard the prey flee: the weight of their four PredatorX -> Move genes
const FLEE = Number(process.env.FLEE ?? 1);
// how far the prey see hunters and plants, with their DetectRadius gene. At 6, hunters that
// only walked at random caught nothing
const PREY_RADIUS = Number(process.env.PREY_RADIUS ?? 3);
// how hard the hunters of generation 1 go to the closest prey. At 0.15 they catch so little at first
// that they are never full, and their efficiency starts high for that reason alone
const CHASE = Number(process.env.CHASE ?? 0.5);

const HUNTERS = 24;
const PREY = 144;
const PLANTS = 432;
const POPULATION = HUNTERS + PREY + PLANTS;
// DETECT_RADIUS: hunters see the prey from this far
const RADIUS = 40;
// the DetectRadius weight of a radius: -4 to +4 is 1 to DETECT_RADIUS, linearly
const radiusWeight = (radius: number) => (radius - 1) / (RADIUS - 1) * 8 - 4;
// the BirthMass weight that multiplies the birth mass by factor (MASS_AT_BIRTH_GENE_RANGE is 4)
const birthMassWeight = (factor: number) => 4 * Math.log(factor) / Math.log(4);

const towards = (seen: "Prey" | "Predator", weight: number, away = false) => [
  gene(`${seen}North`, away ? "MoveSouth" : "MoveNorth", weight),
  gene(`${seen}South`, away ? "MoveNorth" : "MoveSouth", weight),
  gene(`${seen}East`, away ? "MoveWest" : "MoveEast", weight),
  gene(`${seen}West`, away ? "MoveEast" : "MoveWest", weight),
];

const species = [
  { name: "Planta", fixed: PLANTS / POPULATION * 100, generation1: false, zone: 3, mutates: false, genome: [
    gene("Random", "Photosynthesis", 4),
  ] },
  { name: "Herbívoro", fixed: PREY / POPULATION * 100, generation1: false, zone: 2, mutates: false, genome: [
    ...towards("Predator", FLEE, true),
    ...towards("Prey", 0.3),
    gene("Random", "RandomMove", 0.5),
    gene("Random", "Attack", 4),
    gene("Random", "DetectRadius", radiusWeight(PREY_RADIUS)),
    gene("Random", "BirthMass", birthMassWeight(0.75)), // born with 1.5, a quarter of a hunter
  ] },
  { name: "Cazador", share: 1, zone: 1, locks: { sensors: [], actions: ["Attack", "BirthMass"] }, genome: [
    gene("Random", "BirthMass", birthMassWeight(3)), // born with 6
    gene("Random", "Attack", 4),
    gene("Random", "RandomMove", 1),
    ...towards("Prey", CHASE),
    gene("Random", "DetectRadius", 4),
  ] },
];

const config = {
  name: "hunt-efficiency",
  base: "startup",
  generations: 300,
  overrides: {
    constants: {
      POPULATION_DEFAULT_SPECIES: species,
      // with 0.25, a generation with 4 to 8 hunters left has one or two parents, and it can die out
      SELECTION_TOP_SURVIVORS: 0.5,
      DETECT_RADIUS: RADIUS,
    },
    worldControllerData: {
      size: 60,
      stepsPerGen: 300,
      MASS_AT_BIRTH_PLANT: 0.5,
      MASS_AT_BIRTH_ATTACK_PLANT: 2,
      MASS_MAX_MULTIPLE_MASS_AT_BIRT: 1.5,
      PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP: 0.05,
      // the startup costs (0.01 and 0.8) starve every creature before step 300, even without moving
      MASS_BASAL_CONSUMPTION_PER_MASS: 0.0015,
      MOVE_COST_PER_MASS: 0.0035,
      THINK_COST_PER_CONNECTION: 0.0002,
      SEARCH_COST_PER_CELL: 0.00001,
      ATTACK_MIN_PREY_MASS_FACTOR: 1,
      // animals live only from what they eat
      ASSIMILATION_EFFICIENCY: {
        plant: { photosynthesis: 1 },
        animal_small: { photosynthesis: 0, prey: 1 },
        animal_large: { photosynthesis: 0, prey: 1 },
      },
    },
    worldGenerationsData: {
      simulationType: "generational",
      metabolismEnabled: true,
      populationStrategy: "DefaultSpeciesPopulation",
      selectionMethod: { filter: "AliveFilter", ranking: "HuntingEfficiencyRanking" },
      initialPopulation: POPULATION,
      initialGenomeSize: 6,
      maxGenomeSize: 16,
      maxNumberNeurons: 2,
      // high rates, as in hunt.json: only 24 children a generation
      mutationProbability: 0.3,
      geneInsertionDeletionProbability: 0.2,
      deletionRatio: 0.3,
      weightDriftProbability: 0.2,
      enabledSensors: SENSORS,
      enabledActions: ACTIONS,
    },
    worldObjects: [
      { type: "RectangleSpawnArea", data: { x: 0, y: 0, width: 0.1, height: 1, relative: true, zone: 1 } },
      { type: "RectangleSpawnArea", data: { x: 0.15, y: 0, width: 0.85, height: 1, relative: true, zone: 2 } },
      { type: "RectangleSpawnArea", data: { x: 0, y: 0, width: 1, height: 1, relative: true, zone: 3 } },
    ],
  },
  progressEvery: 10,
};

const out = path.join(__dirname, "hunt-efficiency.json");
fs.writeFileSync(out, JSON.stringify(config, null, 2) + "\n");
console.log(`wrote ${out}`);
