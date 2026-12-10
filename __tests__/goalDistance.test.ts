import Creature from "@/simulation/creature/Creature";
import { computeGoalDistances, UNREACHABLE } from "@/simulation/world/grid/goalDistance";
import GoalDistanceSelection from "@/simulation/generations/selection/GoalDistanceSelection";
import { selectionMethodFormatter } from "@/simulation/generations/selection/selectionMethodFormatter";
import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import RectangleReproductionArea from "@/simulation/world/areas/reproduction/RectangleReproductionArea";
import InsideReproductionAreaSelection from "@/simulation/generations/selection/InsideReproductionAreaSelection";
import SelectionMethod from "@/simulation/generations/selection/SelectionMethod";

/* Goal Distance selection: the distances to the goal along free cells, and the progress of creatures */

// a grid drawn as text, one string per row: '#' an obstacle, 'G' the goal, '.' a free cell
function gridOf(rows: string[]) {
  const size = rows.length;
  return {
    size,
    cell: (x: number, y: number) => ({
      isSolid: rows[y][x] === "#",
      objects: rows[y][x] === "G" ? [{ areaType: 0 }] : [],
    }),
  } as any;
}

const at = (distances: Int32Array, size: number, x: number, y: number) => distances[y * size + x];

describe("goal distances", () => {
  test("without obstacles they count diagonal steps", () => {
    const distances = computeGoalDistances(gridOf(["G....", ".....", ".....", ".....", "....."]))!;
    expect(at(distances, 5, 0, 0)).toBe(0);
    expect(at(distances, 5, 4, 4)).toBe(4);
    expect(at(distances, 5, 4, 1)).toBe(4);
  });

  test("they go around walls, as along the corridors of a maze", () => {
    const distances = computeGoalDistances(gridOf([
      "G.#..",
      "..#..",
      "..#..",
      "..#..",
      ".....",
    ]))!;
    // 4 cells away in a straight line, but 8 steps around the wall
    expect(at(distances, 5, 4, 0)).toBe(8);
    expect(at(distances, 5, 2, 4)).toBe(4);
    expect(at(distances, 5, 2, 0)).toBe(UNREACHABLE);
  });

  test("a diagonal between two obstacles is closed, as for Creature.move()", () => {
    const distances = computeGoalDistances(gridOf(["G#.", "#..", "..."]))!;
    expect(at(distances, 3, 1, 1)).toBe(UNREACHABLE);
    expect(at(distances, 3, 2, 2)).toBe(UNREACHABLE);
  });

  test("a diagonal with one free side is open", () => {
    const distances = computeGoalDistances(gridOf(["G#.", "...", "..."]))!;
    expect(at(distances, 3, 1, 1)).toBe(1);
  });

  test("a map without a goal has no distances", () => {
    expect(computeGoalDistances(gridOf(["...", "...", "..."]))).toBeNull();
    // a goal covered by an obstacle is not a goal
    expect(computeGoalDistances({ size: 1, cell: () => ({ isSolid: true, objects: [{ areaType: 0 }] }) } as any)).toBeNull();
  });
});

describe("goal progress of a creature", () => {
  type Probe = {
    position: [number, number]; lastPosition: [number, number];
    goalDistanceAtBirth: number | null; goalDistanceMin: number | null;
    goalProgress: number; updateGoalDistance(): void;
  };

  // distance = x: the goal is the column x = 0
  function newProbe(x: number, tracked = true): Probe {
    const creature = Object.create(Creature.prototype) as Probe;
    Object.assign(creature, {
      generations: { grid: { goalDistanceAt: (cx: number) => cx } },
      position: [x, 0], lastPosition: [x, 0],
      goalDistanceAtBirth: tracked ? x : null, goalDistanceMin: tracked ? x : null,
    });
    return creature;
  }
  function moveTo(creature: Probe, x: number) {
    creature.lastPosition = [creature.position[0], creature.position[1]];
    creature.position = [x, 0];
    creature.updateGoalDistance();
  }

  test("it is the closest it got, and moving away does not take it back", () => {
    const creature = newProbe(10);
    moveTo(creature, 7);
    moveTo(creature, 4);
    moveTo(creature, 9);
    expect(creature.goalDistanceMin).toBe(4);
    expect(creature.goalProgress).toBe(6);
  });

  test("it is 0 when not tracked", () => {
    const creature = newProbe(10, false);
    moveTo(creature, 3);
    expect(creature.goalProgress).toBe(0);
  });
});

describe("GoalDistanceSelection", () => {
  const generationsWith = (progress: number[], alive = true, constants: object = { GOAL_DISTANCE_SELECTION_TOP_SURVIVORS: 0.05 }) => ({
    worldController: { simData: { constants } },
    selectableCreatures: progress.map((goalProgress, id) => ({ id, goalProgress, isAlive: alive })),
  } as any);

  test("keeps the share of living creatures that got closest to the goal", () => {
    const result = new GoalDistanceSelection().getSurvivors(generationsWith([...new Array(40)].map((_, i) => i)));
    expect(result.survivors.map((c: any) => c.goalProgress)).toEqual([39, 38]);
    expect(result.fitnessMaxValue).toBe(39);
  });

  test("keeps at least one, and uses the default share in older files", () => {
    const result = new GoalDistanceSelection().getSurvivors(generationsWith([1, 3, 2], true, {}));
    expect(result.survivors.map((c: any) => c.goalProgress)).toEqual([3]);
  });

  test("returns no survivors and 0 with no living creatures", () => {
    const result = new GoalDistanceSelection().getSurvivors(generationsWith([7], false));
    expect(result).toEqual({ survivors: [], fitnessMaxValue: 0 });
  });

  test("is saved by its name", () => {
    expect(selectionMethodFormatter.serialize(new GoalDistanceSelection())).toEqual("GoalDistanceSelection");
    expect(selectionMethodFormatter.deserialize("GoalDistanceSelection")).toEqual(new GoalDistanceSelection());
  });
});

describe("goal distance in a running world", () => {
  let worldController: WorldController;

  function start(selectionMethod: SelectionMethod) {
    const simulationData: SimulationData = {
      ...startUpScenarioSimulationData,
      worldObjects: [new RectangleReproductionArea(0, 0, 0.2, 0.2)],
      worldControllerData: {
        ...startUpScenarioSimulationData.worldControllerData,
        size: 20, stepsPerGen: 50, pauseBetweenSteps: 0, immediateSteps: 1, pauseBetweenGenerations: 0,
      },
      worldGenerationsData: {
        ...startUpScenarioSimulationData.worldGenerationsData,
        initialPopulation: 30, simulationType: "generational", selectionMethod,
      },
    };
    worldController = new WorldController(simulationData);
    // paused, so that no step runs before the test looks at the creatures
    worldController.startRun(simulationData, undefined, true, true);
  }

  beforeEach(() => {
    jest.useFakeTimers();
    // WorldController schedules with window.setTimeout
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    worldController.pause();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("creatures record their distance at birth and never get further than it", () => {
    start(new GoalDistanceSelection());
    const creatures = worldController.generations.currentCreatures;
    for (const creature of creatures) {
      const [x, y] = creature.position;
      expect(creature.goalDistanceAtBirth).toBe(worldController.grid.goalDistanceAt(x, y));
    }
    for (let i = 0; i < 30; i++) worldController.generations.step();
    for (const creature of worldController.generations.currentCreatures) {
      expect(creature.goalDistanceMin).not.toBeNull();
      expect(creature.goalDistanceMin!).toBeLessThanOrEqual(creature.goalDistanceAtBirth!);
      const [x, y] = creature.position;
      expect(creature.goalDistanceMin!).toBeLessThanOrEqual(worldController.grid.goalDistanceAt(x, y)!);
    }
  });

  test("other selection methods do not track it", () => {
    start(new InsideReproductionAreaSelection());
    for (const creature of worldController.generations.currentCreatures) {
      expect(creature.goalDistanceAtBirth).toBeNull();
      expect(creature.goalProgress).toBe(0);
    }
  });
});
