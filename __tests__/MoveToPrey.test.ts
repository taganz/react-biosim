import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import Genome from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { ActionName } from "@/simulation/creature/brain/CreatureActions";
import { SensorName } from "@/simulation/creature/brain/CreatureSensors";
import CreatureSensors from "@/simulation/creature/brain/CreatureSensors";
import CreatureBrain from "@/simulation/creature/brain/CreatureBrain";
import { MutationMode } from "@/simulation/creature/brain/MutationMode";
import Creature from "@/simulation/creature/Creature";
import { GridPosition } from "@/simulation/world/grid/Grid";

const SENSORS: SensorName[] = ["HorizontalPosition", "PreyNorth", "PreyProximity"];
const ACTIONS: ActionName[] = ["MoveEast", "Photosynthesis", "Attack", "MoveToPrey"];

// withBirthMass: the BirthMass action is enabled, so that animals can be large.
// withDetectRadius: the DetectRadius action is enabled. metabolism: on, with these settings
function makeWorld(radius = 5, withBirthMass = false, withDetectRadius = false,
    metabolism?: Partial<SimulationData["worldControllerData"]>): WorldController {
  const actions: ActionName[] = [...ACTIONS];
  if (withBirthMass) actions.push("BirthMass");
  if (withDetectRadius) actions.push("DetectRadius");
  const simulationData: SimulationData = {
    ...TEST_SIMULATION_DATA,
    constants: { ...TEST_SIMULATION_DATA.constants, DETECT_RADIUS: radius },
    worldObjects: [],
    worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 10, ...metabolism },
    worldGenerationsData: {
      ...TEST_SIMULATION_DATA.worldGenerationsData,
      enabledSensors: [...SENSORS],
      enabledActions: actions,
      metabolismEnabled: metabolism !== undefined,
      initialPopulation: 0,
    },
  };
  return new WorldController(simulationData);
}

// a gene from a sensor to an action, with this weight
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

function plant(world: WorldController, position: GridPosition): Creature {
  return world.generations.newCreature(position, true,
    new Genome([gene(world, "HorizontalPosition", "Photosynthesis", 1)]))!;
}

// a herbivore whose brain drives MoveToPrey from HorizontalPosition (positive away from x = 0)
function hunter(world: WorldController, position: GridPosition, extraGenes: number[] = []): Creature {
  return world.generations.newCreature(position, true, new Genome([
    gene(world, "HorizontalPosition", "Attack", 1),
    gene(world, "HorizontalPosition", "MoveToPrey", 3),
    ...extraGenes,
  ]))!;
}

// a hunter with a BirthMass gene that makes it large (×3.9 with the default range)
function largeHunter(world: WorldController, position: GridPosition): Creature {
  const creature = hunter(world, position, [gene(world, "HorizontalPosition", "BirthMass", 3.9)]);
  expect(creature.trophicLevel).toBe("animal_large");
  return creature;
}

// the urge MoveToPrey adds with output 1, from the prey found now
function urgeTowardsPrey(creature: Creature): [number, number] {
  creature.urgeToMove[0] = 0;
  creature.urgeToMove[1] = 0;
  creature.brain.sensedPrey = CreatureSensors.searchPrey(creature);
  creature.moveToPrey(1);
  return [creature.urgeToMove[0], creature.urgeToMove[1]];
}

describe("PreyProximity sensor", () => {
  function proximity(world: WorldController, creature: Creature): number {
    const sensors = world.generations.sensors;
    return sensors.calculateOutputs(creature)[sensors.sensorNameToId("PreyProximity")];
  }

  test("is 1 next to the prey, 1 / DETECT_RADIUS at the edge of the radius and 0 without prey", () => {
    const world = makeWorld(5);
    const herbivore = hunter(world, [1, 1]);
    expect(proximity(world, herbivore)).toBe(0);
    const far = plant(world, [6, 3]);   // distance 5
    expect(proximity(world, herbivore)).toBeCloseTo(0.2);
    plant(world, [3, 3]);               // distance 2
    expect(proximity(world, herbivore)).toBeCloseTo(0.8);
    plant(world, [2, 2]);               // diagonal neighbour, distance 1
    expect(proximity(world, herbivore)).toBe(1);
    expect(far.isAlive).toBe(true);
  });

  test("counts as a prey sensor, so a brain that reads it searches the prey", () => {
    const world = makeWorld();
    const herbivore = world.generations.newCreature([1, 1], true, new Genome([
      gene(world, "PreyProximity", "Attack", 1),
    ]))!;
    expect(herbivore.brain.usesPreySensors).toBe(true);
    expect(herbivore.brain.usesPreySearch).toBe(true);
  });

  test("sees as prey only what Attack can eat now, as the Threat sensor does", () => {
    const world = makeWorld(5);
    const herbivore = withMass(hunter(world, [1, 1]), 10);
    withMass(plant(world, [2, 1]), 6);          // too heavy to eat
    withMass(hunter(world, [1, 2]), 1);         // an animal of its own trophic level
    expect(proximity(world, herbivore)).toBe(0);
    withMass(plant(world, [4, 1]), 5);          // distance 3, light enough
    expect(proximity(world, herbivore)).toBeCloseTo(0.6);
    // plants and creatures that do not eat have no prey
    const lonePlant = plant(world, [8, 8]);
    withMass(plant(world, [8, 7]), 0.1);
    expect(proximity(world, lonePlant)).toBe(0);
  });

  test("a large animal sees lighter small animals as prey, never plants or other large animals", () => {
    const world = makeWorld(5, true);
    const big = withMass(largeHunter(world, [1, 1]), 10);
    withMass(plant(world, [2, 1]), 1);
    withMass(largeHunter(world, [1, 2]), 1);
    expect(proximity(world, big)).toBe(0);
    const small = withMass(hunter(world, [4, 1]), 2);   // distance 3
    expect(small.trophicLevel).toBe("animal_small");
    expect(proximity(world, big)).toBeCloseTo(0.6);
    // the small animal sees the plant (distance 2), not the large animals
    expect(proximity(world, small)).toBeCloseTo(0.8);
  });
});

describe("one DETECT_RADIUS for every creature", () => {
  function proximity(world: WorldController, creature: Creature): number {
    const sensors = world.generations.sensors;
    return sensors.calculateOutputs(creature)[sensors.sensorNameToId("PreyProximity")];
  }

  test("plants and animals are detected within the same radius", () => {
    const world = makeWorld(3, true);
    const herbivore = hunter(world, [1, 1]);
    plant(world, [5, 1]);               // distance 4: past the radius
    expect(CreatureSensors.searchPrey(herbivore)).toBeNull();
    plant(world, [4, 1]);               // distance 3: the edge
    expect(proximity(world, herbivore)).toBeCloseTo(1 / 3);
    const big = withMass(largeHunter(world, [1, 8]), 10);
    withMass(hunter(world, [5, 8]), 2); // distance 4: past the radius
    expect(proximity(world, big)).toBe(0);
  });

  test("a change of DETECT_RADIUS reaches the living creatures", () => {
    const world = makeWorld(2);
    const herbivore = hunter(world, [1, 5]);
    plant(world, [6, 5]);
    expect(urgeTowardsPrey(herbivore)).toEqual([0, 0]);
    world.simData.constants.DETECT_RADIUS = 6;
    expect(herbivore.brain.detectRadius).toBe(6);
    expect(urgeTowardsPrey(herbivore)).toEqual([1, 0]);
  });
});

describe("DetectRadius gene", () => {
  test("its weight gives a radius from 1 to DETECT_RADIUS, in whole cells; no gene: DETECT_RADIUS", () => {
    expect(CreatureBrain.detectRadiusFromWeight(-4, 10)).toBe(1);
    expect(CreatureBrain.detectRadiusFromWeight(4 - 1 / 8192, 10)).toBe(10);
    expect(CreatureBrain.detectRadiusFromWeight(0, 9)).toBe(5);
    expect(CreatureBrain.detectRadiusFromWeight(null, 10)).toBe(10);
    for (const radius of [1, 4, 10]) {
      expect(CreatureBrain.detectRadiusFromWeight(CreatureBrain.detectRadiusWeight(radius, 10), 10)).toBe(radius);
    }
    // a mutation of 0.5 cells in a radius of 1 to 9
    expect(CreatureBrain.detectRadiusWeightStep({ DETECT_RADIUS_MUTATION_STEP: 0.5 }, 9)).toBeCloseTo(0.5);
  });

  test("the creature searches within the radius of its gene, and the proximity is measured against DETECT_RADIUS", () => {
    const world = makeWorld(8, false, true);
    const weight = CreatureBrain.detectRadiusWeight(3, 8);
    const herbivore = hunter(world, [1, 1], [gene(world, "HorizontalPosition", "DetectRadius", weight)]);
    expect(herbivore.brain.detectRadius).toBe(3);
    plant(world, [5, 1]);               // distance 4: within DETECT_RADIUS, past its own radius
    expect(CreatureSensors.searchPrey(herbivore)).toBeNull();
    plant(world, [4, 1]);               // distance 3
    const sensors = world.generations.sensors;
    expect(sensors.calculateOutputs(herbivore)[sensors.sensorNameToId("PreyProximity")]).toBeCloseTo(6 / 8);
  });

  test("a genome without the gene gets one with DETECT_RADIUS, and the gene is not a connection", () => {
    const world = makeWorld(7, false, true);
    const herbivore = hunter(world, [1, 1]);
    expect(herbivore.brain.detectRadiusGeneIndexes.length).toBe(1);
    expect(herbivore.brain.detectRadius).toBe(7);
    expect(herbivore.brain.brain.connections.length).toBe(2);
    expect(herbivore._mass.genes.detectRadius).toBe(1);
  });

  test("mutations keep exactly one gene and move the radius a little", () => {
    const world = makeWorld(9, false, true, { DETECT_RADIUS_MUTATION_STEP: 0.5 });
    const generations = world.generations;
    const rules = generations.traitGeneRules()!;
    const herbivore = hunter(world, [1, 1], [gene(world, "HorizontalPosition", "DetectRadius", 0)]);
    const id = generations.actions.traitIds().DetectRadius;
    for (let i = 0; i < 50; i++) {
      const genome = herbivore.brain.genome.clone(true, MutationMode.wholeGene, 8, 1, 1, 1, rules);
      const traitGenes = genome.genes.filter((g) => rules.isTraitGene(g));
      expect(traitGenes.length).toBe(1);
      expect(Genome.geneToConnection(traitGenes[0], generations).sinkId).toBe(id);
      const weight = Genome.geneToConnection(traitGenes[0], generations).weight;
      expect(Math.abs(CreatureBrain.detectRadiusFromWeight(weight, 9) - 5)).toBeLessThanOrEqual(1);
    }
  });
});

describe("thinking costs: connections and searches", () => {
  test("each connection of the final network costs THINK_COST_PER_CONNECTION in the steps it thinks", () => {
    const world = makeWorld(5, false, false, { THINK_COST_PER_CONNECTION: 0.01 });
    const herbivore = hunter(world, [1, 1]);
    expect(herbivore.brain.thinkCost).toBeCloseTo(0.02);
  });

  test("a search costs SEARCH_COST_PER_CELL for each cell it reads, as thinking", () => {
    const world = makeWorld(2, false, false, { SEARCH_COST_PER_CELL: 0.01 });
    const herbivore = hunter(world, [5, 5]);
    const before = herbivore.mass;
    herbivore.brain.step();
    // nothing found: the two rings around it, 8 + 16 cells
    expect(before - herbivore.mass).toBeCloseTo(0.24);
    expect(herbivore._mass.totalThinking).toBeCloseTo(0.24);
    // a prey in the first ring ends the search there
    withMass(plant(world, [6, 5]), 0.1);   // light enough to be a prey
    const next = herbivore.mass;
    herbivore.brain.step();
    expect(next - herbivore.mass).toBeCloseTo(0.08);
  });

  test("a brain that does not search pays nothing for searches", () => {
    const world = makeWorld(5, false, false, { SEARCH_COST_PER_CELL: 0.01 });
    const plantCreature = plant(world, [5, 5]);
    const before = plantCreature.mass;
    plantCreature.brain.step();
    expect(plantCreature._mass.totalThinking).toBe(0);
    expect(plantCreature.mass).toBeGreaterThanOrEqual(before);
  });
});

describe("MoveToPrey action", () => {
  test("urges towards a prey that is further than one cell, on both axes", () => {
    const world = makeWorld();
    const herbivore = hunter(world, [5, 5]);
    plant(world, [2, 8]);
    expect(urgeTowardsPrey(herbivore)).toEqual([-1, 1]);
  });

  test("urges on one axis when the prey is in line", () => {
    const world = makeWorld();
    const herbivore = hunter(world, [5, 5]);
    plant(world, [5, 2]);
    expect(urgeTowardsPrey(herbivore)).toEqual([0, -1]);
  });

  test("adds no urge without prey or next to it (N, E, S or W), where it can attack", () => {
    const world = makeWorld();
    const herbivore = hunter(world, [5, 5]);
    expect(urgeTowardsPrey(herbivore)).toEqual([0, 0]);
    plant(world, [6, 5]);
    expect(urgeTowardsPrey(herbivore)).toEqual([0, 0]);
  });

  test("with the prey in a diagonal neighbour, moves on one axis to a free cell, horizontally first", () => {
    const world = makeWorld();
    const herbivore = hunter(world, [5, 5]);
    plant(world, [6, 6]);
    expect(urgeTowardsPrey(herbivore)).toEqual([1, 0]);
    // the cell to the east is taken by a creature that is not prey: vertically
    hunter(world, [6, 5]);
    expect(urgeTowardsPrey(herbivore)).toEqual([0, 1]);
    // both cells taken: no urge
    hunter(world, [5, 6]);
    expect(urgeTowardsPrey(herbivore)).toEqual([0, 0]);
  });

  test("the brain searches the prey for MoveToPrey without prey sensors, and the creature moves towards it", () => {
    const world = makeWorld();
    const herbivore = hunter(world, [5, 5]);
    plant(world, [5, 2]);
    expect(herbivore.brain.usesPreySensors).toBe(false);
    expect(herbivore.brain.usesPreySearch).toBe(true);
    herbivore.urgeToMove[0] = 0;
    herbivore.urgeToMove[1] = 0;
    herbivore.brain.step();
    expect(herbivore.brain.sensedPrey?.position).toEqual([5, 2]);
    expect(herbivore.urgeToMove[0]).toBe(0);
    expect(herbivore.urgeToMove[1]).toBeLessThan(0);
  });

  test("a brain not connected to MoveToPrey and without prey sensors does not search", () => {
    const world = makeWorld();
    const herbivore = world.generations.newCreature([5, 5], true, new Genome([
      gene(world, "HorizontalPosition", "Attack", 1),
    ]))!;
    plant(world, [5, 2]);
    herbivore.brain.step();
    expect(herbivore.brain.usesPreySearch).toBe(false);
    expect(herbivore.brain.sensedPrey).toBeNull();
  });
});
