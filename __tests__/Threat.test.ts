import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import Genome from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { ActionName } from "@/simulation/creature/brain/CreatureActions";
import { SensorName } from "@/simulation/creature/brain/CreatureSensors";
import CreatureSensors from "@/simulation/creature/brain/CreatureSensors";
import Creature from "@/simulation/creature/Creature";
import { GridPosition } from "@/simulation/world/grid/Grid";
import { detectClosest, detectClosestClassified } from "@/simulation/world/grid/GridDetect";

const SENSORS: SensorName[] = ["HorizontalPosition", "VerticalPosition", "Threat"];
const ACTIONS: ActionName[] = ["MoveEast", "Photosynthesis", "Attack", "FleeOrChase"];
const RADIUS = 5;

// withBirthMass: the BirthMass action is enabled, so that animals can be large
function makeWorld(withBirthMass = false): WorldController {
  const simulationData: SimulationData = {
    ...TEST_SIMULATION_DATA,
    constants: { ...TEST_SIMULATION_DATA.constants, DETECT_RADIUS: RADIUS, DETECT_RADIUS_PLANTS: RADIUS },
    worldObjects: [],
    worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 10 },
    worldGenerationsData: {
      ...TEST_SIMULATION_DATA.worldGenerationsData,
      enabledSensors: [...SENSORS],
      enabledActions: withBirthMass ? [...ACTIONS, "BirthMass"] : [...ACTIONS],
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

// an animal; the sensor of extraGene makes another species
function animal(world: WorldController, position: GridPosition, mass = 10, extraGenes: number[] = []): Creature {
  return withMass(world.generations.newCreature(position, true, new Genome([
    gene(world, "HorizontalPosition", "Attack", 1),
    ...extraGenes,
  ]))!, mass);
}

function threat(world: WorldController, creature: Creature): number {
  const sensors = world.generations.sensors;
  return sensors.calculateOutputs(creature)[sensors.sensorNameToId("Threat")];
}

// the urge FleeOrChase adds with this output, from the creature found now
function urge(creature: Creature, output: number): [number, number] {
  creature.urgeToMove[0] = 0;
  creature.urgeToMove[1] = 0;
  creature.brain.sensedThreat = CreatureSensors.searchThreat(creature);
  creature.fleeOrChase(output);
  return [creature.urgeToMove[0] + 0, creature.urgeToMove[1] + 0];
}

describe("Threat sensor", () => {
  test("is 0 with nobody around", () => {
    const world = makeWorld();
    expect(threat(world, animal(world, [1, 1]))).toBe(0);
  });

  test("is negative for a prey and positive for a predator, larger the closer it is", () => {
    const world = makeWorld();
    const herbivore = animal(world, [1, 1], 10);
    const prey = plant(world, [6, 3], 1);           // distance 5
    expect(threat(world, herbivore)).toBeCloseTo(-1 / RADIUS);
    expect(threat(world, prey)).toBeCloseTo(1 / RADIUS);
    plant(world, [2, 2], 1);                         // diagonal neighbour
    expect(threat(world, herbivore)).toBe(-1);
  });

  test("skips creatures that are neither prey nor predator", () => {
    const world = makeWorld();
    const herbivore = animal(world, [1, 1], 10);
    plant(world, [2, 1], 6);                          // too heavy to eat
    animal(world, [1, 2], 10);                        // same trophic level
    expect(threat(world, herbivore)).toBe(0);
    plant(world, [4, 1], 1);                          // distance 3
    expect(threat(world, herbivore)).toBeCloseTo(-3 / RADIUS);
  });

  test("a large animal is a predator of small animals, which are its prey", () => {
    const world = makeWorld(true);
    const small = animal(world, [1, 1], 2);
    const big = animal(world, [3, 1], 10, [gene(world, "VerticalPosition", "BirthMass", 3.9)]);
    expect(small.trophicLevel).toBe("animal_small");
    expect(big.trophicLevel).toBe("animal_large");
    expect(threat(world, small)).toBeCloseTo((RADIUS - 1) / RADIUS);
    expect(threat(world, big)).toBeCloseTo(-(RADIUS - 1) / RADIUS);
    // a large animal is neither prey nor predator of a plant or of another large animal
    const lone = animal(world, [8, 8], 10, [gene(world, "VerticalPosition", "BirthMass", 3.9)]);
    plant(world, [8, 6], 1);
    animal(world, [6, 8], 2, [gene(world, "VerticalPosition", "BirthMass", 3)]);
    expect(threat(world, lone)).toBe(0);
  });
});

describe("FleeOrChase action", () => {
  test("a positive output urges away from the creature, a negative one towards it", () => {
    const world = makeWorld();
    const herbivore = animal(world, [5, 5], 10);
    plant(world, [2, 8], 1);
    expect(urge(herbivore, 0.5)).toEqual([0.5, -0.5]);
    expect(urge(herbivore, -0.5)).toEqual([-0.5, 0.5]);
  });

  test("on one axis when the creature is in line, and nothing without one", () => {
    const world = makeWorld();
    const herbivore = animal(world, [5, 5], 10);
    expect(urge(herbivore, 1)).toEqual([0, 0]);
    plant(world, [5, 2], 1);
    expect(urge(herbivore, 1)).toEqual([0, 1]);
    expect(urge(herbivore, -1)).toEqual([0, -1]);
  });

  test("chasing stops next to the prey, where it can attack, like MoveToPrey", () => {
    const world = makeWorld();
    const herbivore = animal(world, [5, 5], 10);
    plant(world, [6, 5], 1);
    expect(urge(herbivore, -1)).toEqual([0, 0]);
    expect(urge(herbivore, 1)).toEqual([-1, 0]);
  });

  test("the brain searches for FleeOrChase without the sensor, and a plant makes a herbivore flee", () => {
    const world = makeWorld();
    const herbivore = world.generations.newCreature([5, 5], true, new Genome([
      gene(world, "HorizontalPosition", "Attack", 1),
      gene(world, "HorizontalPosition", "FleeOrChase", -3),
    ]))!;
    withMass(herbivore, 10);
    plant(world, [5, 2], 1);
    expect(herbivore.brain.usesThreatSearch).toBe(true);
    herbivore.urgeToMove[0] = 0;
    herbivore.urgeToMove[1] = 0;
    herbivore.brain.step();
    expect(herbivore.brain.sensedThreat?.position).toEqual([5, 2]);
    expect(herbivore.urgeToMove[1]).toBeLessThan(0);   // negative output: towards the prey
  });

  test("a brain without the sensor or the action does not search", () => {
    const world = makeWorld();
    const herbivore = animal(world, [5, 5], 10);
    plant(world, [5, 2], 1);
    herbivore.brain.step();
    expect(herbivore.brain.usesThreatSearch).toBe(false);
    expect(herbivore.brain.sensedThreat).toBeNull();
  });
});

describe("detectClosestClassified", () => {
  test("finds the same creature as detectClosest when it classifies by genus", () => {
    const world = makeWorld();
    const grid = world.generations.grid;
    // a fixed pseudo-random layout of plants and animals
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let n = 0; n < 30; n++) {
      const position: GridPosition = [Math.floor(next() * 10), Math.floor(next() * 10)];
      if (grid.isTileEmpty(position[0], position[1])) {
        if (next() < 0.5) plant(world, position); else animal(world, position);
      }
    }
    const byGenus = (_searcher: Creature, creature: Creature) => creature._genus === "plant" ? 1 : 0;
    for (let x = 0; x < 10; x++) {
      for (let y = 0; y < 10; y++) {
        for (const radius of [1, 3, 5]) {
          const expected = detectClosest(grid, [x, y], radius, "plant");
          const found = detectClosestClassified(grid, [x, y], radius, radius, null as unknown as Creature, byGenus);
          expect(found && { position: found.position, distance: found.distance }).toEqual(
            expected && { position: expected.position, distance: expected.distance });
        }
      }
    }
  });
});

describe("detectClosestClassified with two radii", () => {
  test("finds plants within the plant radius and animals within the animal radius, the closest first", () => {
    const world = makeWorld();
    const grid = world.generations.grid;
    const everything = () => 1;
    const search = (plantRadius: number, animalRadius: number) =>
      detectClosestClassified(grid, [0, 0], plantRadius, animalRadius, null as unknown as Creature, everything)?.position ?? null;
    plant(world, [2, 2]);
    animal(world, [4, 0]);
    expect(search(5, 5)).toEqual([2, 2]);
    expect(search(1, 5)).toEqual([4, 0]);   // the plant is past its radius
    expect(search(1, 3)).toBeNull();
    expect(search(2, 0)).toEqual([2, 2]);   // a radius of 0 skips animals
    expect(search(0, 4)).toEqual([4, 0]);
  });
});

