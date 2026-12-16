import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { runHeadless, SimulationOverrides } from "@/simulation/headless/runHeadless";
import {
  evolutionBase, evolutionSimulationData, MAZE_POPULATION, mazeOverrides, measureMaze, measureSelection,
  SELECTION_DEFAULT_OPTIONS, SELECTION_SIZE, selectionOverrides, climateChangeZone,
} from "@/simulation/aula/evolutionScenarios";
import { changeWorldObjects } from "@/simulation/aula/GenerationsWorld";

/*
The classroom pages about evolution (/aula/seleccion, /aula/laberinto): their scenarios are valid
settings, their maps are what the pages say, and with a fixed seed evolution does what the
activities ask the students to see.
*/

// The runs below step hundreds of creatures for many generations: seconds alone, more when every
// suite runs in parallel, so they have a time limit of their own (Jest's is 5 s)
const RUN_TIMEOUT = 60000;

/** runs a scenario with real timers and returns the score of each generation */
function runGenerations<S>(overrides: SimulationOverrides, seed: number, generations: number, measure: (c: WorldController) => S): Promise<S[]> {
  const controller = new WorldController(startUpScenarioSimulationData);
  const sim = evolutionSimulationData(controller, overrides, seed);
  sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
  const scores: S[] = [];
  return new Promise((resolve, reject) => {
    controller.events.addEventListener(WorldEvents.initializeWorld, () => {
      if (scores.length > 0) {
        controller.pause();
        reject(new Error(`died out after generation ${scores.length}`));
      }
    });
    controller.events.addEventListener(WorldEvents.endStep, () => {
      if (controller.currentStep !== controller.stepsPerGen) return;
      scores.push(measure(controller));
      if (scores.length === generations) {
        controller.pause();
        resolve(scores);
      }
    });
    controller.startRun(sim);
  });
}

/** the columns covered by the reproduction areas of a scenario */
function goalColumns(overrides: SimulationOverrides): number[] {
  const controller = new WorldController(startUpScenarioSimulationData);
  controller.startRun(evolutionSimulationData(controller, overrides, 1));
  controller.pause();
  const grid = controller.grid;
  const columns = new Set<number>();
  for (let x = 0; x < grid.size; x++) {
    for (let y = 0; y < grid.size; y++) {
      if (grid.cell(x, y).objects.some((obj) => obj.areaType === 0)) columns.add(x);
    }
  }
  return [...columns].sort((a, b) => a - b);
}

describe("classroom evolution scenarios", () => {
  beforeEach(() => {
    (globalThis as Record<string, unknown>).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("the overrides only use settings that exist", async () => {
    for (const overrides of [selectionOverrides({ zone: "corners", size: "small", mutation: "high" }), mazeOverrides({ maze: "hard" })]) {
      const result = await runHeadless({ base: "startup", generations: 1, overrides, seed: 1 });
      expect(result.unknownKeys).toEqual([]);
    }
  }, RUN_TIMEOUT);

  test("a run has no seed of its own, so every run is different", () => {
    const controller = new WorldController(startUpScenarioSimulationData);
    expect(evolutionBase(controller, selectionOverrides({ ...SELECTION_DEFAULT_OPTIONS, zone: "left", size: "large" })).worldControllerData.seed).toBeUndefined();
    expect(evolutionBase(controller, mazeOverrides({ maze: "easy" }), 5).worldControllerData.seed).toBe(5);
  });

  test("the safe zones on the left and on the right are the same size and touch the edge", () => {
    for (const size of ["large", "small"] as const) {
      const left = goalColumns(selectionOverrides({ ...SELECTION_DEFAULT_OPTIONS, zone: "left", size }));
      const right = goalColumns(selectionOverrides({ ...SELECTION_DEFAULT_OPTIONS, zone: "right", size }));
      expect(left[0]).toBe(0);
      expect(right[right.length - 1]).toBe(SELECTION_SIZE - 1);
      expect(right.length).toBe(left.length);
    }
  });

  test("the climate change moves the safe zone and keeps the creatures where they are", () => {
    const options = { ...SELECTION_DEFAULT_OPTIONS, zone: "left" as const };
    const controller = new WorldController(startUpScenarioSimulationData);
    controller.startRun(evolutionSimulationData(controller, selectionOverrides(options), 1));
    controller.pause();
    // the creatures are rebuilt on the new grid, with the same genes in the same cells
    const snapshot = () => controller.generations.currentCreatures.map((creature) =>
      `${creature.position[0]},${creature.position[1]}:${creature.brain.genome.genes.join(",")}`);
    const before = snapshot();
    const restarts = jest.fn();
    controller.events.addEventListener(WorldEvents.initializeWorld, restarts);
    changeWorldObjects(controller, selectionOverrides({ ...options, zone: climateChangeZone(options.zone) }));
    expect(snapshot()).toEqual(before);
    expect(controller.currentGen).toBe(1);
    const right = goalColumns(selectionOverrides({ ...options, zone: "right" }));
    for (let x = 0; x < controller.size; x++) {
      const goal = controller.grid.cell(x, 0).objects.some((obj) => obj.areaType === 0);
      expect(goal).toBe(right.includes(x));
    }
    expect(restarts).toHaveBeenCalledTimes(1);
  });

  test("every maze can be solved, and its exit is the right edge", () => {
    for (const maze of ["easy", "medium", "hard"] as const) {
      const controller = new WorldController(startUpScenarioSimulationData);
      controller.startRun(evolutionSimulationData(controller, mazeOverrides({ maze }), 1));
      controller.pause();
      // every creature is born where the exit can be reached, some way from it
      for (const creature of controller.generations.currentCreatures) {
        expect(creature.goalDistanceAtBirth).toBeGreaterThan(20);
      }
      expect(controller.generations.currentCreatures.length).toBe(MAZE_POPULATION);
      expect(goalColumns(mazeOverrides({ maze })).at(-1)).toBe(controller.size - 1);
    }
  });

  test("natural selection: the share that reaches the safe zone grows from chance to most", async () => {
    const scores = await runGenerations(selectionOverrides({ ...SELECTION_DEFAULT_OPTIONS, zone: "left", size: "large" }), 1, 10, measureSelection);
    expect(scores[0].survivalPercent).toBeLessThan(40);
    expect(scores[9].survivalPercent).toBeGreaterThan(80);
  }, RUN_TIMEOUT);

  test("the maze: chance gets few creatures out, selection many", async () => {
    const scores = await runGenerations(mazeOverrides({ maze: "easy" }), 1, 25, measureMaze);
    expect(scores[0].arrivedPercent).toBeLessThan(10);
    expect(scores[24].arrivedPercent).toBeGreaterThan(25);
    expect(scores[24].averagePercent).toBeGreaterThan(scores[0].averagePercent);
  }, RUN_TIMEOUT);
});
