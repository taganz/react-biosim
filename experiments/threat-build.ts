/*
 * Builds experiments/threat.json, a headless config to try the Threat sensor and the FleeOrChase
 * action: a continuous run with plants and two species of animals that can eat each other.
 *
 *   npx tsx experiments/threat-build.ts
 *   npm run sim -- experiments/threat.json --generations 30
 *
 * results/threat/setup.sim is then the file to open in the app.
 *
 * Species of generation 1 (DefaultSpeciesPopulation):
 * - Planta:   Random -> Photosynthesis, Random -> Reproduction
 * - Huidor:   Threat -> FleeOrChase (+): flees predators and chases prey;
 *             Threat -> Attack (-): attacks when a prey is next to it;
 *             Random -> RandomMove (wanders), Oscillator -> Reproduction
 * - Paseante: the control, without Threat: Random -> RandomMove, Random -> Attack,
 *             Oscillator -> Reproduction
 */
import fs from "node:fs";
import path from "node:path";
import { encodeGene } from "../simulation/creature/brain/genomeEditing";
import { NeuronType } from "../simulation/creature/brain/Neuron";

const SENSORS = ["HorizontalPosition", "VerticalPosition", "Oscillator", "Random", "Threat"];
const ACTIONS = ["MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove",
  "Photosynthesis", "Reproduction", "Attack", "FleeOrChase"];

// a gene from a sensor to an action (see docs/reference/sensors-and-actions.md#gene-encoding)
function gene(sensor: string, action: string, weight: number): number {
  const sensorId = SENSORS.indexOf(sensor);
  const actionId = ACTIONS.indexOf(action);
  if (sensorId < 0 || actionId < 0) throw new Error(`unknown ${sensor} or ${action}`);
  return encodeGene({ sourceType: NeuronType.SENSOR, sourceId: sensorId, sinkType: NeuronType.ACTION, sinkId: actionId, weight });
}

const species = [
  { name: "Planta", share: 6, genome: [
    gene("Random", "Photosynthesis", 3),
    gene("Random", "Reproduction", 3),
  ] },
  { name: "Huidor", share: 1, genome: [
    gene("Threat", "FleeOrChase", 4),
    gene("Threat", "Attack", -4),
    gene("Random", "RandomMove", 1),
    gene("Oscillator", "Reproduction", 2),
  ] },
  { name: "Paseante", share: 1, genome: [
    gene("Random", "RandomMove", 1),
    gene("Random", "Attack", 4),
    gene("Oscillator", "Reproduction", 2),
  ] },
];

const config = {
  name: "threat",
  base: "startup",
  overrides: {
    constants: { POPULATION_DEFAULT_SPECIES: species },
    worldControllerData: {
      size: 100,
      stepsPerGen: 300,
      PHOTOSYNTHESIS_WATER_UPTAKE_PER_STEP: 0.25,
      MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE: 0.005,
      MOVE_COST_PER_MASS: 0.04,
      ATTACK_MIN_PREY_MASS_FACTOR: 1,
      // ATTACK_SAME_GENUS, which let these animals eat each other, no longer exists: animals eat
      // other animals only when they are large (BirthMass), so this setup needs rebuilding with those
      // animals live only from what they eat: without this, mutants with Photosynthesis win
      ASSIMILATION_EFFICIENCY: { plant: { photosynthesis: 1 }, animal_small: { photosynthesis: 0, prey: 1 }, animal_large: { photosynthesis: 0, prey: 1 } },
    },
    worldGenerationsData: {
      simulationType: "continuous",
      metabolismEnabled: true,
      maxAge: 1000,
      populationStrategy: "DefaultSpeciesPopulation",
      initialPopulation: 2400,
      initialGenomeSize: 4,
      maxGenomeSize: 8,
      maxNumberNeurons: 1,
      // no mutations: only the three species compete, as they are
      mutationProbability: 0,
      geneInsertionDeletionProbability: 0,
      enabledSensors: SENSORS,
      enabledActions: ACTIONS,
    },
  },
};

const out = path.join(__dirname, "threat.json");
fs.writeFileSync(out, JSON.stringify(config, null, 2) + "\n");
console.log(`Wrote ${out}`);
