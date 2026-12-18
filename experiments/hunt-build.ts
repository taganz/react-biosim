/*
 * Builds experiments/hunt.json, a headless config that trains a pack of hunters to catch prey that
 * do not evolve.
 *
 *   npx tsx experiments/hunt-build.ts
 *   npm run sim -- experiments/hunt.json --generations 1000
 *
 * FLEE, RADIUS and PREY_RADIUS can be given as environment variables (see below). Results are in
 * experiments/hunt-notes.md.
 *
 * results/hunt/final.sim is then the file to open in the app.
 *
 * - Generational run, without metabolism: an attack kills its prey at the first bite, so a
 *   hunter's score is the number of prey it caught (Creature.animalKillCount).
 * - 60 creatures a generation in a 60 x 60 world:
 *   - Herbívoro: a fixed species (50 of 60, 83.3 %): 50 copies every generation, never parents, never
 *     mutate, born in a herd in the centre (spawn zone 2). It flees the closest hunter with the
 *     predator sensors (PredatorNorth -> MoveSouth, and so on), seen within PREY_RADIUS cells, and
 *     otherwise wanders. Its Attack gene
 *     only makes it an animal, a small one, the prey of large animals; it has nothing to eat.
 *   - Cazador: the 10 creatures the Lab Species strategy makes, born on the left edge (spawn zone 1).
 *     Generation 1 is a seed with nothing but a BirthMass gene of weight 3.2 (birth mass x3.0, a large
 *     animal, the only level that eats small animals, heavy enough for any prey), Random -> Attack, a
 *     random walk and a search radius of RADIUS cells, to see the herd from the edge. How to find
 *     and chase prey is left to evolution: the prey sensors and the moves are enabled. Attack is locked,
 *     so mutations never take its last gene.
 * - Selection PreyCaughtSelection: the 3 hunters (30 %) that caught the most prey are the parents of
 *   the next 10; ties go to those that end closest to a prey. The fitness of each generation is the
 *   prey caught by the whole pack, out of 50.
 * - High mutation rates, for a pack of 10.
 */
import fs from "node:fs";
import path from "node:path";

const SENSORS = ["HorizontalPosition", "VerticalPosition", "Age", "Oscillator", "Random",
  "HorizontalBorderDistance", "VerticalBorderDistance",
  "PreyNorth", "PreyEast", "PreySouth", "PreyWest", "PreyProximity",
  "PredatorNorth", "PredatorEast", "PredatorSouth", "PredatorWest"];
const ACTIONS = ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward",
  "Attack", "BirthMass", "DetectRadius"];

// a gene from a sensor to an action (see docs/reference/sensors-and-actions.md#gene-encoding);
// the weight is kept in its 16 bits, as encodeGene() does
function gene(sensor: string, action: string, weight: number): number {
  const sensorId = SENSORS.indexOf(sensor);
  const actionId = ACTIONS.indexOf(action);
  if (sensorId < 0 || actionId < 0) throw new Error(`unknown ${sensor} or ${action}`);
  const w = Math.min(4 - 1 / 8192, Math.max(-4, weight));
  return ((1 << 31) | (sensorId << 24) | (1 << 23) | (actionId << 16) | (Math.round((w + 4) * 8192) & 65535)) | 0;
}

// how hard the prey flee: the weight of their four PredatorX -> Move genes. At 4 they move away at
// every step, as fast as a hunter, and are never caught; at 1 they move about 2 steps in 3
const FLEE = Number(process.env.FLEE ?? 1);
// the radius of the searches (DETECT_RADIUS): hunters see this far, so they can see the herd from the edge
const RADIUS = Number(process.env.RADIUS ?? 40);
// how far the prey see the hunters, with their DetectRadius gene
const PREY_RADIUS = Number(process.env.PREY_RADIUS ?? 6);
// the DetectRadius weight of a radius: -4 to +4 is 1 to DETECT_RADIUS, linearly
const radiusWeight = (radius: number) => (radius - 1) / (RADIUS - 1) * 8 - 4;

const species = [
  { name: "Herbívoro", fixed: 50 / 60 * 100, generation1: false, zone: 2, mutates: false, genome: [
    gene("PredatorNorth", "MoveSouth", FLEE),
    gene("PredatorSouth", "MoveNorth", FLEE),
    gene("PredatorEast", "MoveWest", FLEE),
    gene("PredatorWest", "MoveEast", FLEE),
    gene("Random", "RandomMove", 0.5),
    gene("Random", "Attack", -4),
    gene("Random", "DetectRadius", radiusWeight(PREY_RADIUS)),
  ] },
  { name: "Cazador", share: 1, zone: 1, locks: { sensors: [], actions: ["Attack"] }, genome: [
    gene("Random", "BirthMass", 3.2),
    gene("Random", "Attack", 4),
    gene("Random", "RandomMove", 1),
    gene("Random", "DetectRadius", 4),
  ] },
];

const config = {
  name: "hunt",
  base: "startup",
  overrides: {
    constants: {
      POPULATION_DEFAULT_SPECIES: species,
      SELECTION_TOP_SURVIVORS: 0.3,
      DETECT_RADIUS: RADIUS,
    },
    worldControllerData: {
      size: 60,
      stepsPerGen: 300,
    },
    worldGenerationsData: {
      simulationType: "generational",
      metabolismEnabled: false,
      populationStrategy: "DefaultSpeciesPopulation",
      selectionMethod: "PreyCaughtSelection",
      initialPopulation: 60,
      initialGenomeSize: 6,
      maxGenomeSize: 16,
      maxNumberNeurons: 2,
      // a pack of 10 has 10 children a generation: with the default rates (0.05 and 0.015) a new gene
      // appears once in about 100 generations, too rarely to learn anything
      mutationProbability: 0.3,
      geneInsertionDeletionProbability: 0.2,
      deletionRatio: 0.3,
      weightDriftProbability: 0.2,
      enabledSensors: SENSORS,
      enabledActions: ACTIONS,
    },
    worldObjects: [
      { type: "RectangleSpawnArea", data: { x: 0, y: 0.35, width: 0.1, height: 0.3, relative: true, zone: 1 } },
      { type: "RectangleSpawnArea", data: { x: 0.4, y: 0.4, width: 0.2, height: 0.2, relative: true, zone: 2 } },
    ],
  },
  progressEvery: 10,
};

const out = path.join(__dirname, "hunt.json");
fs.writeFileSync(out, JSON.stringify(config, null, 2) + "\n");
console.log(`wrote ${out}`);
