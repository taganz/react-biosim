/*
 * Builds two headless configs for a three-level food chain in a continuous run: plants,
 * herbivores (small animals) and carnivores (large animals, made large with a BirthMass gene).
 *
 *   npx tsx experiments/predator-prey-build.ts
 *   npm run sim -- experiments/predator-prey.json --generations 100 --seed 1 --name pp-s1
 *   npm run sim -- experiments/predator-prey-nocarn.json --generations 100 --seed 1 --name pp-nocarn-s1
 *
 * Questions: do the three levels coexist, and do herbivores and carnivores oscillate with a lag
 * (Lotka-Volterra)? Do the carnivores hold the herbivores down and so leave more plants (top-down
 * control, a trophic cascade)? predator-prey-nocarn.json is the same world without carnivores.
 * Compare nextPlants, nextAnimalsSmall and nextAnimalsLarge in generations.csv over several seeds.
 *
 * Species of generation 1 (DefaultSpeciesPopulation), no mutations: pure ecology.
 * - Planta:     Random -> Photosynthesis, Random -> Reproduction
 * - Herbivoro:  Threat -> FleeOrChase (+): flees carnivores, chases plants;
 *               Threat -> Attack (-): bites the prey next to it;
 *               Random -> RandomMove, Oscillator -> Reproduction; birth mass x1 (small)
 * - Carnivoro:  the same brain, so it chases herbivores; BirthMass gene with weight 2.2 ->
 *               birth mass x2.1 (large), so it eats herbivores and has no predator
 *
 * Spatial refuges (the engine has no area that only herbivores can enter, so these are obstacles
 * that block everyone, as in Huffaker's mite experiments):
 * - predator-prey-walls.json: walls split the world into 3 x 3 rooms joined by 3-cell doors
 * - predator-prey-cover.json: a lattice of 2 x 2 blocks every 6 cells, which breaks long chases
 *   (FleeOrChase heads straight for its target and gets stuck against obstacles)
 *
 * Tried and dropped: herbivores with Random -> MoveToPrey (they head for plants at full speed and
 * do not flee) eat every plant in two generations and die out.
 */
import fs from "node:fs";
import path from "node:path";
import { encodeGene } from "../simulation/creature/brain/genomeEditing";
import { NeuronType } from "../simulation/creature/brain/Neuron";

const SENSORS = ["HorizontalPosition", "VerticalPosition", "Oscillator", "Random", "Threat"];
// in the order of the data tables of CreatureSensors / CreatureActions: genes address the
// position in the enabled list, which follows that order
const ACTIONS = ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove",
  "Photosynthesis", "Reproduction", "Attack", "MoveToPrey", "FleeOrChase", "BirthMass"];

// a gene from a sensor to an action (see docs/reference/sensors-and-actions.md#gene-encoding)
function gene(sensor: string, action: string, weight: number): number {
  const sensorId = SENSORS.indexOf(sensor);
  const actionId = ACTIONS.indexOf(action);
  if (sensorId < 0 || actionId < 0) throw new Error(`unknown ${sensor} or ${action}`);
  return encodeGene({ sourceType: NeuronType.SENSOR, sourceId: sensorId, sinkType: NeuronType.ACTION, sinkId: actionId, weight });
}

const chaser = [
  gene("Threat", "FleeOrChase", 4),
  gene("Threat", "Attack", -4),
  gene("Random", "RandomMove", 1),
  gene("Oscillator", "Reproduction", 2),
];
type MapObject = { type: string, data: { x: number, y: number, width: number, height: number, relative: true } };

const SIZE = 60;
const rect = (x: number, y: number, width: number, height: number): MapObject =>
  ({ type: "RectangleObject", data: { x, y, width, height, relative: true } });

// walls along x (or y) = 1/3 and 2/3, each with a door in the middle of every room
function walls(): MapObject[] {
  const t = 1 / SIZE; // one cell thick
  const door = 3 / SIZE;
  const objects: MapObject[] = [];
  for (const at of [1 / 3, 2 / 3]) {
    let from = 0;
    for (const centre of [1 / 6, 1 / 2, 5 / 6]) {
      const to = centre - door / 2;
      objects.push(rect(at, from, t, to - from)); // vertical
      objects.push(rect(from, at, to - from, t)); // horizontal
      from = centre + door / 2;
    }
    objects.push(rect(at, from, t, 1)); // runs past the edge: cells outside are dropped, and sizes are floored
    objects.push(rect(from, at, 1, t));
  }
  return objects;
}

// 2 x 2 blocks every 6 cells
function cover(): MapObject[] {
  const objects: MapObject[] = [];
  for (let x = 3; x < SIZE; x += 6)
    for (let y = 3; y < SIZE; y += 6)
      objects.push(rect(x / SIZE, y / SIZE, 2 / SIZE, 2 / SIZE));
  return objects;
}

function config(name: string, withCarnivores: boolean, worldObjects: MapObject[] = []) {
  const species = [
    { name: "Planta", share: 12, genome: [
      gene("Random", "Photosynthesis", 3),
      gene("Random", "Reproduction", 3),
    ] },
    { name: "Herbivoro", share: 3, genome: [...chaser, gene("Random", "BirthMass", 0)] },
    ...(withCarnivores ? [{ name: "Carnivoro", share: 1, genome: [...chaser, gene("Random", "BirthMass", 2.2)] }] : []),
  ];
  return {
    name,
    base: "startup",
    generations: 100,
    maxRestarts: 0,
    maxSeconds: 3600,
    progressEvery: 10,
    overrides: {
      ...(worldObjects.length ? { worldObjects } : {}),
      constants: { POPULATION_DEFAULT_SPECIES: species },
      worldControllerData: {
        size: SIZE,
        stepsPerGen: 300,
        PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP: 0.25,
        MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE: 0.005,
        MOVE_COST_PER_MASS: 0.04,
        // a prey may weigh up to twice its attacker: herbivores (3) eat grown plants (up to 5),
        // carnivores (~6.4) any herbivore
        ATTACK_MIN_PREY_MASS_FACTOR: 0.5,
        // animals live only from what they eat
        ASSIMILATION_EFFICIENCY: {
          plant: { photosynthesis: 1 },
          animal_small: { photosynthesis: 0, prey: 1 },
          animal_large: { photosynthesis: 0, prey: 1 },
        },
      },
      worldGenerationsData: {
        simulationType: "continuous",
        metabolismEnabled: true,
        maxAge: 1000,
        populationStrategy: "DefaultSpeciesPopulation",
        initialPopulation: 900,
        initialGenomeSize: 4,
        maxGenomeSize: 8,
        maxNumberNeurons: 1,
        // no mutations: only the three species, as they are
        mutationProbability: 0,
        geneInsertionDeletionProbability: 0,
        enabledSensors: SENSORS,
        enabledActions: ACTIONS,
      },
    },
  };
}

const configs: [string, boolean, MapObject[]][] = [
  ["predator-prey", true, []],
  ["predator-prey-nocarn", false, []],
  ["predator-prey-walls", true, walls()],
  ["predator-prey-cover", true, cover()],
];
for (const [file, withCarnivores, objects] of configs) {
  const out = path.join(__dirname, `${file}.json`);
  fs.writeFileSync(out, JSON.stringify(config(file, withCarnivores, objects), null, 2) + "\n");
  console.log(`Wrote ${out}`);
}
