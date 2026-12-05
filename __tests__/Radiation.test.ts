import { Grid } from "@/simulation/world/grid/Grid";
import RectangleRadiationArea from "@/simulation/world/areas/radiation/RectangleRadiationArea";
import EllipseRadiationArea from "@/simulation/world/areas/radiation/EllipseRadiationArea";
import RectangleRainArea from "@/simulation/world/areas/rain/RectangleRainArea";
import { deserializeObjects, serializeObjects } from "@/simulation/serialization/formatters/objectsSerialization";
import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import Genome from "@/simulation/creature/brain/Genome";
import CreatureGenus from "@/simulation/creature/CreatureGenus";
import CreatureSensors from "@/simulation/creature/brain/CreatureSensors";
import { setSeed } from "@/simulation/helpers/random";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";

describe("GridRadiation", () => {
  test("without radiation areas the normal level is 1 everywhere", () => {
    const grid = new Grid(10, [new RectangleRainArea(0, 0, 0.5, 0.5, true, 3)], 1);
    expect(grid.radiation.at(0, 0)).toBe(1);
    expect(grid.radiation.at(9, 9)).toBe(1);
    expect(grid.radiation.hasExcess).toBe(false);
  });

  test("with radiation areas: their weights add up where they overlap, 0 outside them", () => {
    const grid = new Grid(10, [
      new RectangleRadiationArea(0, 0, 0.5, 1, true, 2),
      new RectangleRadiationArea(0, 0, 0.5, 0.5, true, 0.5),
      // negative weights count as 0
      new RectangleRadiationArea(0, 0.5, 0.5, 0.5, true, -4),
    ], 1);
    expect(grid.radiation.at(1, 1)).toBe(2.5);
    expect(grid.radiation.at(1, 8)).toBe(2);
    expect(grid.radiation.at(8, 8)).toBe(0);
  });

  test("a pulse raises a circle, most at the centre, and decays back to the normal level", () => {
    const grid = new Grid(20, [], 1);
    const radiation = grid.radiation;
    const cells = radiation.pulse(10, 10, 3, 8);
    expect(cells).toBeGreaterThan(20);
    expect(radiation.at(10, 10)).toBeCloseTo(1 + 8, 6);
    expect(radiation.at(13, 10)).toBeCloseTo(1 + 8 * (1 - 3 / 4), 6);
    expect(radiation.at(14, 10)).toBe(1);
    expect(radiation.at(13, 13)).toBe(1);
    expect(radiation.totalExcess).toBeGreaterThan(8);

    // one half-life halves the excess
    for (let step = 0; step < 10; step++) radiation.decay(10);
    expect(radiation.at(10, 10)).toBeCloseTo(1 + 4, 6);

    for (let step = 0; step < 300; step++) radiation.decay(10);
    expect(radiation.hasExcess).toBe(false);
    expect(radiation.at(10, 10)).toBe(1);
    expect(radiation.totalExcess).toBe(0);
  });

  test("a pulse near the border stays in the world", () => {
    const grid = new Grid(5, [], 1);
    expect(() => grid.radiation.pulse(0, 0, 10, 5)).not.toThrow();
    expect(grid.radiation.at(4, 4)).toBeGreaterThan(1);
  });

  test("the excess is restored over the normal levels of another map", () => {
    const grid = new Grid(10, [], 1);
    grid.radiation.pulse(2, 2, 1, 4);
    const excess = grid.radiation.excess();
    const other = new Grid(10, [new RectangleRadiationArea(0, 0, 1, 1, true, 3)], 1);
    expect(other.radiation.restoreExcess(excess)).toBe(true);
    expect(other.radiation.at(2, 2)).toBeCloseTo(3 + 4, 6);
    expect(other.radiation.at(8, 8)).toBe(3);
    expect(other.radiation.hasExcess).toBe(true);
    expect(new Grid(9, [], 1).radiation.restoreExcess(excess)).toBe(false);
  });

  test("radiation areas are saved and loaded by name, with their weight", () => {
    const objects = deserializeObjects(serializeObjects([
      new RectangleRadiationArea(0, 0, 0.5, 0.5, true, 2),
      new EllipseRadiationArea(0.2, 0.2, 0.3, 0.3, true, 0.5),
    ]));
    expect(objects[0]).toBeInstanceOf(RectangleRadiationArea);
    expect(objects[1]).toBeInstanceOf(EllipseRadiationArea);
    expect((objects[0] as RectangleRadiationArea).radiation).toBe(2);
    expect((objects[1] as EllipseRadiationArea).radiation).toBe(0.5);
    expect(objects[0].areaType).toBe(3);
  });
});

describe("radiation and births", () => {
  // every child mutates, unless the radiation of its parent's cell is 0
  function world(objects: SimulationData["worldObjects"]): WorldController {
    const sim: SimulationData = {
      ...TEST_SIMULATION_DATA,
      worldObjects: objects,
      worldGenerationsData: {
        ...TEST_SIMULATION_DATA.worldGenerationsData,
        mutationProbability: 1,
        geneInsertionDeletionProbability: 0,
        deletionRatio: 0,
      },
    };
    return new WorldController(sim);
  }

  function childrenChanged(controller: WorldController, parentPosition: [number, number]): number {
    setSeed(1);
    const generations = controller.generations;
    const genome = new Genome([CreatureGenus.mainGeneForGenus(generations, "plant"), 0x12345678, 0x0abcdef0]);
    const parent = generations.newCreature(parentPosition, true, genome);
    let changed = 0;
    for (let i = 0; i < 20; i++) {
      const position = controller.grid.getRandomAvailablePosition()!;
      const child = generations.newCreature(position, false, parent.brain.genome, parent);
      if (child.brain.genome.genes.some((gene, index) => gene !== parent.brain.genome.genes[index])) changed++;
    }
    return changed;
  }

  test("outside the radiation areas the children do not mutate", () => {
    const controller = world([new RectangleRadiationArea(0, 0, 0.2, 0.2, true, 1)]);
    expect(childrenChanged(controller, [40, 40])).toBe(0);
  });

  test("inside a radiation area, or after a pulse, they do", () => {
    const controller = world([new RectangleRadiationArea(0, 0, 0.2, 0.2, true, 1)]);
    expect(childrenChanged(controller, [2, 2])).toBeGreaterThan(10);

    const pulsed = world([new RectangleRadiationArea(0, 0, 0.2, 0.2, true, 1)]);
    pulsed.irradiate(40, 40, 2, 5);
    expect(childrenChanged(pulsed, [40, 40])).toBeGreaterThan(10);
  });

  test("the Radiation sensor reads the radiation of the cell", () => {
    const controller = world([]);
    const sensors = new CreatureSensors();
    sensors.loadFromList(["Radiation"]);
    const creature = controller.generations.newCreature([10, 10], true);
    const read = () => sensors.calculateOutputs(creature)[0];
    expect(read()).toBeCloseTo(0.5, 6);
    controller.irradiate(10, 10, 0, 3);
    expect(read()).toBeCloseTo(4 / 5, 6);
  });
});
