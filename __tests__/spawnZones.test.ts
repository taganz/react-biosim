import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import RectangleSpawnArea from "@/simulation/world/areas/spawn/RectangleSpawnArea";
import AsexualZonePopulation from "@/simulation/generations/population/AsexualZonePopulation";
import { countsByArea, nextZoneNumber, planPlacement, spawnAreas, spawnZoneNumbers, zoneNumbersOf } from "@/simulation/generations/population/spawnZones";
import { selectPopulationStrategy } from "@/simulation/generations/population/populationStrategyOptions";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { deserializeObjects, serializeObjects } from "@/simulation/serialization/formatters/objectsSerialization";
import Creature from "@/simulation/creature/Creature";
import Genome from "@/simulation/creature/brain/Genome";
import { setSeed } from "@/simulation/helpers/random";

// a 40 x 40 world with two spawn areas: 20 x 10 cells at the top left and 10 x 10 at the bottom right.
// With three, a third of 5 x 10 cells at the bottom left
function newWorld(gen: number, three = false): WorldController {
  const simulationData: SimulationData = {
    ...TEST_SIMULATION_DATA,
    worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 40 },
    worldGenerationsData: {
      ...TEST_SIMULATION_DATA.worldGenerationsData,
      populationStrategy: new AsexualZonePopulation(),
      initialPopulation: three ? 35 : 30,
    },
    worldObjects: [
      new RectangleSpawnArea(0, 0, 0.5, 0.25),
      new RectangleSpawnArea(0.75, 0.75, 0.25, 0.25),
      ...(three ? [new RectangleSpawnArea(0, 0.75, 0.125, 0.25)] : []),
    ],
  };
  const worldController = new WorldController(simulationData);
  worldController.currentGen = gen;
  return worldController;
}

function zoneCovering(worldController: WorldController, creature: Creature): number {
  const areas = spawnAreas(worldController.grid);
  const objects = worldController.grid.cell(creature.position[0], creature.position[1]).objects;
  const index = areas.findIndex((area) => objects.includes(area));
  return index < 0 ? -1 : spawnZoneNumbers(areas)[index];
}

describe('spawn zones', () => {

  beforeEach(() => setSeed(1234));

  test('countsByArea splits in proportion to the cells, giving the rounding to the largest remainders', () => {
    const area = (cells: number) => ({ pixels: new Array(cells) }) as never;
    expect(countsByArea([area(200), area(100)], 30)).toEqual([20, 10]);
    expect(countsByArea([area(3), area(3), area(3)], 10)).toEqual([4, 3, 3]);
    expect(countsByArea([area(1), area(2)], 10)).toEqual([3, 7]);
    expect(countsByArea([area(0), area(0)], 5)).toEqual([3, 2]);
    expect(countsByArea([], 5)).toEqual([]);
  });

  test('generation 1 is split among the spawn areas in proportion to their size', () => {
    const worldController = newWorld(1);
    worldController.generations.populationStrategy.populate(worldController.generations);
    const creatures = worldController.generations.currentCreatures;
    expect(creatures.length).toBe(30);
    for (const creature of creatures) {
      expect(zoneCovering(worldController, creature)).toBe(creature.spawnZone);
    }
    expect(creatures.filter((c) => c.spawnZone === 1).length).toBe(20);
    expect(creatures.filter((c) => c.spawnZone === 2).length).toBe(10);
  });

  test('children are placed in the spawn area of their parent', () => {
    const first = newWorld(1);
    first.generations.populationStrategy.populate(first.generations);
    const inZone = (zone: number) => first.generations.currentCreatures.filter((c) => c.spawnZone === zone);
    // two survivors from the big area and one from the small one, which end the generation anywhere
    const parents = [inZone(1)[0], inZone(1)[1], inZone(2)[0]];
    parents.forEach((parent, i) => { parent.position = [20 + i, 20]; });

    const second = newWorld(2);
    second.generations.populationStrategy.populate(second.generations, parents);
    const children = second.generations.currentCreatures;
    expect(children.length).toBe(30);
    for (const child of children) {
      const parent = parents.find((p) => p.id === child.parentId)!;
      expect(child.spawnZone).toBe(parent.spawnZone);
      expect(zoneCovering(second, child)).toBe(parent.spawnZone);
    }
    expect(children.filter((c) => c.spawnZone === 2).length).toBe(10);
  });

  test('with three spawn areas, each keeps its share and its lineages', () => {
    const first = newWorld(1, true);
    first.generations.populationStrategy.populate(first.generations);
    const creatures = first.generations.currentCreatures;
    for (const creature of creatures) {
      expect(zoneCovering(first, creature)).toBe(creature.spawnZone);
    }
    expect([1, 2, 3].map((zone) => creatures.filter((c) => c.spawnZone === zone).length)).toEqual([20, 10, 5]);

    // one survivor from each area
    const parents = [1, 2, 3].map((zone) => creatures.find((c) => c.spawnZone === zone)!);
    const second = newWorld(2, true);
    second.generations.populationStrategy.populate(second.generations, parents);
    const children = second.generations.currentCreatures;
    expect(children.length).toBe(35);
    for (const child of children) {
      const parent = parents.find((p) => p.id === child.parentId)!;
      expect(child.spawnZone).toBe(parent.spawnZone);
      expect(zoneCovering(second, child)).toBe(parent.spawnZone);
    }
    expect(new Set(children.map((c) => c.spawnZone))).toEqual(new Set([1, 2, 3]));
  });

  test('a parent without a spawn zone gives its children the zone that covers its cell', () => {
    const first = newWorld(1);
    const parent = first.generations.newCreature([35, 35], true, new Genome([0]));
    expect(parent.spawnZone).toBeNull();

    const second = newWorld(2);
    second.generations.populationStrategy.populate(second.generations, [parent]);
    for (const child of second.generations.currentCreatures) {
      expect(child.spawnZone).toBe(2);
      expect(zoneCovering(second, child)).toBe(2);
    }
  });

  test('restarting a generation from its genomes splits them among the spawn areas', () => {
    const worldController = newWorld(5);
    const genomes = [...new Array(30)].map(() => new Genome([0]));
    worldController.generations.populateWithGenomes(genomes);
    const creatures = worldController.generations.currentCreatures;
    expect(creatures.filter((c) => c.spawnZone === 1 && zoneCovering(worldController, c) === 1).length).toBe(20);
    expect(creatures.filter((c) => c.spawnZone === 2 && zoneCovering(worldController, c) === 2).length).toBe(10);
  });
});

describe('numbered spawn zones', () => {

  beforeEach(() => {
    setSeed(1234);
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  const area = (cells: number, zone: number | null = null) => ({ pixels: new Array(cells), zone }) as never;

  test('areas without a number take the lowest one not used, in drawing order', () => {
    expect(spawnZoneNumbers([area(1), area(1), area(1)])).toEqual([1, 2, 3]);
    expect(spawnZoneNumbers([area(1), area(1, 1), area(1), area(1, 4)])).toEqual([2, 1, 3, 4]);
    expect(spawnZoneNumbers([area(1, 2), area(1, 2), area(1)])).toEqual([2, 2, 1]);
    expect(nextZoneNumber([area(1, 1), area(1, 3)])).toBe(2);
    expect(nextZoneNumber([])).toBe(1);
    expect(zoneNumbersOf([area(1, 3), area(1, 1), area(1, 3)])).toEqual([1, 3]);
  });

  test('planPlacement sends each creature to its zone, split among the areas of the zone by size', () => {
    // zone 1: areas 0 (200 cells) and 2 (100 cells); zone 2: area 1
    const areas = [area(200, 1), area(100, 2), area(100, 1)];
    const plan = planPlacement(areas, [1, 1, 1, null, null, null, null, 2, 7]);
    expect(plan.area.slice(0, 3)).toEqual([0, 0, 2]);
    expect(plan.area[7]).toBe(1);
    // any zone, and a number the map does not have: among all the areas by size
    expect(plan.area.filter((a, i) => (i >= 3 && i <= 6) || i === 8)).toEqual([0, 0, 0, 1, 2]);
    expect(plan.zone).toEqual(plan.area.map((a) => [1, 2, 1][a]));
    expect(plan.counts).toEqual([5, 2, 2]);
  });

  test('with no zone given, planPlacement fills the areas in drawing order, as before the numbers', () => {
    const plan = planPlacement([area(200), area(100)], new Array(30).fill(null));
    expect(plan.area).toEqual([...new Array(20).fill(0), ...new Array(10).fill(1)]);
    expect(plan.zone).toEqual([...new Array(20).fill(1), ...new Array(10).fill(2)]);
  });

  // a 40 x 40 world: zone 2 at the top left (two areas of 20 x 10 and 10 x 10) and zone 1 at the bottom right
  function zonedWorld(strategy: string, species: object[], gen = 1): WorldController {
    const simulationData: SimulationData = {
      ...TEST_SIMULATION_DATA,
      constants: { ...TEST_SIMULATION_DATA.constants, POPULATION_DEFAULT_SPECIES: species as never },
      worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 40 },
      worldGenerationsData: {
        ...TEST_SIMULATION_DATA.worldGenerationsData,
        populationStrategy: selectPopulationStrategy(strategy),
        initialPopulation: 30,
      },
      worldObjects: [
        new RectangleSpawnArea(0, 0, 0.5, 0.25, true, 2),
        new RectangleSpawnArea(0.75, 0.75, 0.25, 0.25, true, 1),
        new RectangleSpawnArea(0, 0.25, 0.25, 0.25, true, 2),
      ],
    };
    const worldController = new WorldController(simulationData);
    worldController.currentGen = gen;
    return worldController;
  }

  const A = [Genome.connectionToGene({ sourceType: NeuronType.SENSOR, sourceId: 1, sinkType: NeuronType.ACTION, sinkId: 0, weight: 1 })];
  const B = [Genome.connectionToGene({ sourceType: NeuronType.SENSOR, sourceId: 2, sinkType: NeuronType.ACTION, sinkId: 1, weight: 1 })];
  const isOf = (creature: Creature, genes: number[]) => creature.brain.genome.genes[0] === genes[0];

  test('Default Species: a species with a zone is born in it, one without in any', () => {
    const worldController = zonedWorld("DefaultSpeciesPopulation", [
      { name: "a", genome: A, zone: 1 },
      { name: "b", genome: B },
    ]);
    worldController.generations.populate();
    const creatures = worldController.generations.currentCreatures;
    const a = creatures.filter((c) => isOf(c, A));
    const b = creatures.filter((c) => isOf(c, B));
    expect(a.length).toBe(15);
    expect(b.length).toBe(15);
    for (const creature of creatures) expect(zoneCovering(worldController, creature)).toBe(creature.spawnZone);
    expect(a.every((c) => c.spawnZone === 1)).toBe(true);
    // b in any zone: split by size among the three areas (200, 100 and 100 cells)
    expect(b.filter((c) => c.spawnZone === 2).length).toBe(11);
    expect(b.filter((c) => c.spawnZone === 1).length).toBe(4);
  });

  test('a species with a zone the map does not have is born in any', () => {
    const worldController = zonedWorld("DefaultSpeciesPopulation", [{ name: "a", genome: A, zone: 5 }]);
    worldController.generations.populate();
    const zones = worldController.generations.currentCreatures.map((c) => c.spawnZone);
    expect(zones.filter((z) => z === 2).length).toBe(22);
    expect(zones.filter((z) => z === 1).length).toBe(8);
  });

  test('fixed copies of a species with a zone are born in it, every generation', () => {
    const worldController = zonedWorld("AsexualZonePopulation", [
      { name: "a", genome: A, generation1: false, fixed: 20, zone: 2 },
    ]);
    const generations = worldController.generations;
    generations.populate();
    const fixed = () => generations.currentCreatures.filter((c) => c.fixedCopy);
    expect(fixed().length).toBe(6);
    for (const creature of fixed()) {
      expect(creature.spawnZone).toBe(2);
      expect(zoneCovering(worldController, creature)).toBe(2);
    }
    const survivor = generations.currentCreatures.find((c) => !c.fixedCopy)!;
    generations.selectionMethod = {
      name: "Test", shouldResetLastCreatureIdCreatedEveryGeneration: false,
      getSurvivors: () => ({ survivors: [survivor], fitnessMaxValue: 0 }),
    } as never;
    worldController.currentGen = 2;
    generations.selectionAndRepopulate();
    expect(fixed().length).toBe(6);
    expect(fixed().every((c) => c.spawnZone === 2 && zoneCovering(worldController, c) === 2)).toBe(true);
    // the children of the survivor are born in its zone
    const children = generations.currentCreatures.filter((c) => c.parentId === survivor.id);
    expect(children.length).toBe(24);
    expect(children.every((c) => c.spawnZone === survivor.spawnZone && zoneCovering(worldController, c) === survivor.spawnZone)).toBe(true);
  });

  test('a lineage keeps its zone number when the areas are drawn in another order', () => {
    const first = zonedWorld("DefaultSpeciesPopulation", [{ name: "a", genome: A, zone: 1 }]);
    first.generations.populate();
    const parent = first.generations.currentCreatures[0];
    expect(parent.spawnZone).toBe(1);
    // the same map with zone 1 drawn first, and the parent far from it
    const second = zonedWorld("AsexualZonePopulation", [], 2);
    second.simData.worldObjects.reverse();
    second.grid.objects.reverse();
    parent.position = [5, 5];
    second.generations.populationStrategy.populate(second.generations, [parent]);
    const children = second.generations.currentCreatures;
    expect(children.length).toBe(30);
    expect(children.every((c) => c.spawnZone === 1 && zoneCovering(second, c) === 1)).toBe(true);
  });

  test('the zone number of an area is saved, and an area saved without one has none', () => {
    const [withZone, withoutZone] = serializeObjects([
      new RectangleSpawnArea(0, 0, 0.5, 0.5, true, 3),
      new RectangleSpawnArea(0.5, 0.5, 0.5, 0.5),
    ]);
    expect(withZone.data).toMatchObject({ zone: 3 });
    expect(withoutZone.data).not.toHaveProperty("zone");
    const [a, b] = deserializeObjects([withZone, withoutZone]) as RectangleSpawnArea[];
    expect(a.zone).toBe(3);
    expect(b.zone).toBeNull();
    expect(a.clone().zone).toBe(3);
    const [bad] = deserializeObjects([{ ...withZone, data: { ...withZone.data, zone: 0 } }]) as RectangleSpawnArea[];
    expect(bad.zone).toBeNull();
  });
});
