import WorldController from "@/simulation/world/WorldController";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import Genome from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import CreatureSensors from "@/simulation/creature/brain/CreatureSensors";
import Creature from "@/simulation/creature/Creature";
import RectangleObject from "@/simulation/world/objects/RectangleObject";
import RectangleReproductionArea from "@/simulation/world/areas/reproduction/RectangleReproductionArea";
import WorldObject from "@/simulation/world/objects/WorldObject";
import { Grid, GridPosition } from "@/simulation/world/grid/Grid";
import { hasLineOfSight } from "@/simulation/world/grid/GridDetect";

const SIZE = 10;

// an obstacle of one cell for each position
function obstacles(...cells: GridPosition[]): WorldObject[] {
  return cells.map(([x, y]) => new RectangleObject(x, y, 1, 1, false));
}

function sees(objects: WorldObject[], from: GridPosition, to: GridPosition): boolean {
  return hasLineOfSight(new Grid(SIZE, objects, 1), from[0], from[1], to[0], to[1]);
}

describe("hasLineOfSight", () => {
  test("an obstacle covers exactly its cell", () => {
    const grid = new Grid(SIZE, obstacles([3, 4]), 1);
    const solid: GridPosition[] = [];
    for (let x = 0; x < SIZE; x++) for (let y = 0; y < SIZE; y++) if (grid.cell(x, y).isSolid) solid.push([x, y]);
    expect(solid).toEqual([[3, 4]]);
  });

  test("an obstacle on a straight or diagonal line blocks it, one beside it does not", () => {
    expect(sees(obstacles([3, 1]), [1, 1], [5, 1])).toBe(false);
    expect(sees(obstacles([3, 2]), [1, 1], [5, 1])).toBe(true);
    expect(sees(obstacles([3, 3]), [1, 1], [5, 5])).toBe(false);
    expect(sees(obstacles([3, 2]), [1, 1], [5, 5])).toBe(true);
    expect(sees(obstacles([6, 1]), [1, 1], [5, 1])).toBe(true);   // past the target
  });

  test("a diagonal step is blocked only between two obstacles", () => {
    expect(sees(obstacles([2, 1]), [1, 1], [2, 2])).toBe(true);
    expect(sees(obstacles([2, 1], [1, 2]), [1, 1], [2, 2])).toBe(false);
  });

  test("a line between two cells is blocked only if both are obstacles", () => {
    // from (1, 1) to (3, 2) the middle is between (2, 1) and (2, 2)
    expect(sees(obstacles([2, 1]), [1, 1], [3, 2])).toBe(true);
    expect(sees(obstacles([2, 2]), [1, 1], [3, 2])).toBe(true);
    expect(sees(obstacles([2, 1], [2, 2]), [1, 1], [3, 2])).toBe(false);
  });

  test("areas do not block the sight", () => {
    expect(sees([new RectangleReproductionArea(3, 0, 1, SIZE, false)], [1, 1], [5, 1])).toBe(true);
  });

  test("is symmetric", () => {
    const grid = new Grid(SIZE, obstacles([2, 3], [4, 4], [5, 1], [6, 6], [7, 5], [3, 7], [1, 6]), 1);
    const clear: boolean[] = [];
    const back: boolean[] = [];
    for (let a = 0; a < SIZE * SIZE; a++) {
      for (let b = 0; b < SIZE * SIZE; b++) {
        const [ax, ay, bx, by] = [a % SIZE, Math.floor(a / SIZE), b % SIZE, Math.floor(b / SIZE)];
        if (grid.cell(ax, ay).isSolid || grid.cell(bx, by).isSolid) continue;
        clear.push(hasLineOfSight(grid, ax, ay, bx, by));
        back.push(hasLineOfSight(grid, bx, by, ax, ay));
      }
    }
    expect(clear).toEqual(back);
    expect(clear).toContain(false);
  });
});

describe("searches with obstacles", () => {
  function makeWorld(worldObjects: WorldObject[]): WorldController {
    return new WorldController({
      ...TEST_SIMULATION_DATA,
      constants: { ...TEST_SIMULATION_DATA.constants, DETECT_RADIUS: 6 },
      worldObjects,
      worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: SIZE },
      worldGenerationsData: {
        ...TEST_SIMULATION_DATA.worldGenerationsData,
        enabledSensors: ["HorizontalPosition"],
        enabledActions: ["Photosynthesis", "Attack"],
        metabolismEnabled: false,
        initialPopulation: 0,
      },
    });
  }

  function creature(world: WorldController, position: GridPosition, action: "Photosynthesis" | "Attack", mass: number): Creature {
    const created = world.generations.newCreature(position, true, new Genome([Genome.connectionToGene({
      sourceType: NeuronType.SENSOR, sourceId: 0,
      sinkType: NeuronType.ACTION, sinkId: world.generations.actions.actionNameToId(action), weight: 1,
    })]))!;
    created._mass._mass = mass;
    return created;
  }

  const wall = () => [new RectangleObject(4, 0, 1, SIZE, false)];

  test("neither the prey nor the predator is seen through a wall", () => {
    const open = makeWorld([]);
    const herbivore = creature(open, [2, 5], "Attack", 10);
    const plant = creature(open, [6, 5], "Photosynthesis", 1);
    expect(CreatureSensors.searchPrey(herbivore)?.position).toEqual([6, 5]);
    expect(CreatureSensors.searchThreat(herbivore)?.value).toBe(-1);
    expect(CreatureSensors.searchPredator(plant)?.position).toEqual([2, 5]);

    const walled = makeWorld(wall());
    const herbivore2 = creature(walled, [2, 5], "Attack", 10);
    const plant2 = creature(walled, [6, 5], "Photosynthesis", 1);
    expect(CreatureSensors.searchPrey(herbivore2)).toBeNull();
    expect(CreatureSensors.searchThreat(herbivore2)).toBeNull();
    expect(CreatureSensors.searchPredator(plant2)).toBeNull();
  });

  test("a hidden prey does not hide one in sight further away", () => {
    const world = makeWorld(wall());
    const herbivore = creature(world, [3, 5], "Attack", 10);
    creature(world, [5, 5], "Photosynthesis", 1);
    creature(world, [3, 9], "Photosynthesis", 1);
    expect(CreatureSensors.searchPrey(herbivore)?.position).toEqual([3, 9]);
  });
});
