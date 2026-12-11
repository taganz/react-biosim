import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import Genome from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { ActionName } from "@/simulation/creature/brain/CreatureActions";
import CreatureSensors, { SensorName } from "@/simulation/creature/brain/CreatureSensors";
import Creature from "@/simulation/creature/Creature";
import { GridPosition } from "@/simulation/world/grid/Grid";
import { lastSearch } from "@/simulation/world/grid/GridDetect";

const PREDATOR_SENSORS: SensorName[] = ["PredatorProximity", "PredatorNorth", "PredatorEast", "PredatorSouth", "PredatorWest"];
const SENSORS: SensorName[] = ["HorizontalPosition", "VerticalPosition", ...PREDATOR_SENSORS];
const ACTIONS: ActionName[] = ["MoveEast", "Photosynthesis", "Attack", "BirthMass"];
const RADIUS = 5;

function makeWorld(): WorldController {
  const simulationData: SimulationData = {
    ...TEST_SIMULATION_DATA,
    constants: { ...TEST_SIMULATION_DATA.constants, DETECT_RADIUS: RADIUS },
    worldObjects: [],
    worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 10 },
    worldGenerationsData: {
      ...TEST_SIMULATION_DATA.worldGenerationsData,
      enabledSensors: [...SENSORS],
      enabledActions: [...ACTIONS],
      metabolismEnabled: false,
      initialPopulation: 0,
    },
  };
  return new WorldController(simulationData);
}

function gene(world: WorldController, sensor: SensorName, action: ActionName, weight: number): number {
  return Genome.connectionToGene({
    sourceType: NeuronType.SENSOR, sourceId: world.generations.sensors.sensorNameToId(sensor),
    sinkType: NeuronType.ACTION, sinkId: world.generations.actions.actionNameToId(action), weight,
  });
}

function withMass(creature: Creature, mass: number): Creature {
  creature._mass._mass = mass;
  return creature;
}

function plant(world: WorldController, position: GridPosition, mass = 1): Creature {
  return withMass(world.generations.newCreature(position, true,
    new Genome([gene(world, "HorizontalPosition", "Photosynthesis", 1)]))!, mass);
}

// a small animal; extraGenes are added to its genome
function smallAnimal(world: WorldController, position: GridPosition, mass = 2, extraGenes: number[] = []): Creature {
  return withMass(world.generations.newCreature(position, true, new Genome([
    gene(world, "HorizontalPosition", "Attack", 1),
    ...extraGenes,
  ]))!, mass);
}

// a large animal: a BirthMass gene with a high weight
function largeAnimal(world: WorldController, position: GridPosition, mass = 10): Creature {
  return withMass(world.generations.newCreature(position, true, new Genome([
    gene(world, "HorizontalPosition", "Attack", 1),
    gene(world, "VerticalPosition", "BirthMass", 3.9),
  ]))!, mass);
}

// the predator sensors of the creature, by name
function predatorValues(world: WorldController, creature: Creature): Record<string, number> {
  const sensors = world.generations.sensors;
  const values = sensors.calculateOutputs(creature);
  return Object.fromEntries(PREDATOR_SENSORS.map((name) => [name, values[sensors.sensorNameToId(name)]]));
}

describe("Predator sensors", () => {
  test("are 0 with no predator around", () => {
    const world = makeWorld();
    const small = smallAnimal(world, [5, 5]);
    plant(world, [5, 6]);                       // its prey, not its predator
    smallAnimal(world, [6, 5]);                 // same trophic level
    expect(predatorValues(world, small)).toEqual({
      PredatorProximity: 0, PredatorNorth: 0, PredatorEast: 0, PredatorSouth: 0, PredatorWest: 0,
    });
  });

  test("a large animal is the predator of a small one: proximity and direction", () => {
    const world = makeWorld();
    const small = smallAnimal(world, [5, 5]);
    const big = largeAnimal(world, [7, 2]);     // distance 3, up and to the right
    expect(big.trophicLevel).toBe("animal_large");
    expect(predatorValues(world, small)).toEqual({
      PredatorProximity: (RADIUS + 1 - 3) / RADIUS, PredatorNorth: 1, PredatorEast: 1, PredatorSouth: 0, PredatorWest: 0,
    });
  });

  test("a neighbour gives 1, and the closest predator counts", () => {
    const world = makeWorld();
    const small = smallAnimal(world, [5, 5]);
    largeAnimal(world, [1, 5]);
    largeAnimal(world, [5, 6]);                  // below, next to it
    expect(predatorValues(world, small)).toEqual({
      PredatorProximity: 1, PredatorNorth: 0, PredatorEast: 0, PredatorSouth: 1, PredatorWest: 0,
    });
  });

  test("a predator too light to eat it is not a predator", () => {
    const world = makeWorld();
    const small = smallAnimal(world, [5, 5], 6);
    largeAnimal(world, [5, 3], 10);              // needs ATTACK_MIN_PREY_MASS_FACTOR × 6
    expect(predatorValues(world, small).PredatorProximity).toBe(0);
  });

  test("small animals are the predators of plants", () => {
    const world = makeWorld();
    const prey = plant(world, [5, 5], 1);
    smallAnimal(world, [3, 5], 2);
    expect(predatorValues(world, prey)).toMatchObject({ PredatorProximity: (RADIUS - 1) / RADIUS, PredatorWest: 1 });
  });

  test("a predator past the creature's radius is not seen", () => {
    const world = makeWorld();
    const small = smallAnimal(world, [0, 0]);
    largeAnimal(world, [RADIUS + 1, 0]);
    expect(predatorValues(world, small).PredatorProximity).toBe(0);
  });

  test("a large animal has no predator and does not search", () => {
    const world = makeWorld();
    const big = largeAnimal(world, [5, 5]);
    largeAnimal(world, [5, 6], 100);
    expect(CreatureSensors.searchPredator(big)).toBeNull();
    expect(lastSearch.cellsRead).toBe(0);
  });

  test("the brain searches only when it reads a predator sensor", () => {
    const world = makeWorld();
    const reader = smallAnimal(world, [5, 5], 2, [gene(world, "PredatorEast", "MoveEast", -2)]);
    const other = smallAnimal(world, [1, 1], 2);
    largeAnimal(world, [8, 5]);
    expect(reader.brain.usesPredatorSearch).toBe(true);
    expect(other.brain.usesPredatorSearch).toBe(false);
    reader.brain.step();
    other.brain.step();
    expect(reader.brain.sensedPredator?.position).toEqual([8, 5]);
    expect(other.brain.sensedPredator).toBeNull();
    // the input of the network is the value of the sensor
    expect(reader.brain.brain.inputs[world.generations.sensors.sensorNameToId("PredatorEast")]).toBe(1);
  });
});
