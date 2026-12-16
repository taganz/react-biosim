import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import Genome from "@/simulation/creature/brain/Genome";
import {
  evolutionSimulationData, MAZE_BEST, MAZE_SIZE, MAZE_STEPS, mazeOverrides, MazeBestInfo, measureMaze,
} from "@/simulation/aula/evolutionScenarios";
import { BestCreature, TrailRecorder } from "@/simulation/aula/bestCreature";

/*
The best creature of the maze page (/aula/laberinto): the recorder picks the creature the selection
ranks first, keeps its whole path, and copies of its genome run unchanged from the start area.
*/

/** runs the easy maze with a seed for some generations, recording the trails, and returns the best of the last */
function runMaze(generations: number): Promise<{ best: BestCreature<MazeBestInfo> | null; bestPercent: number }> {
  const controller = new WorldController(startUpScenarioSimulationData);
  const sim = evolutionSimulationData(controller, mazeOverrides({ maze: "easy" }), 3);
  sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
  const recorder = new TrailRecorder(MAZE_BEST);
  return new Promise((resolve) => {
    controller.events.addEventListener(WorldEvents.endStep, () => {
      recorder.record(controller);
      if (controller.currentStep === controller.stepsPerGen && controller.currentGen === generations) {
        controller.pause();
        resolve({ best: recorder.best(controller, false), bestPercent: measureMaze(controller).bestPercent });
      }
    });
    controller.startRun(sim);
  });
}

// Steps of 150 creatures over 8 generations take a few seconds alone, more when every suite runs in
// parallel, so the run is shared by the tests and has a time limit of its own (Jest's is 5 s)
const MAZE_TIMEOUT = 60000;

describe("the best creature of the maze", () => {
  let best: BestCreature<MazeBestInfo> | null;
  let bestPercent: number;

  beforeAll(async () => {
    (globalThis as Record<string, unknown>).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    ({ best, bestPercent } = await runMaze(8));
  }, MAZE_TIMEOUT);
  afterAll(() => {
    jest.restoreAllMocks();
  });

  test("is the one that got furthest, with its whole path", () => {
    expect(best).not.toBeNull();
    const found = best!;
    expect(found.generation).toBe(8);
    expect(found.complete).toBe(true);
    expect(found.worldSize).toBe(MAZE_SIZE);
    expect(found.info.percent).toBeCloseTo(bestPercent, 6);
    // its birth cell and one cell per step, each a move of at most one cell
    expect(found.trail).toHaveLength(MAZE_STEPS + 1);
    for (let i = 1; i < found.trail.length; i++) {
      expect(Math.abs(found.trail[i][0] - found.trail[i - 1][0])).toBeLessThanOrEqual(1);
      expect(Math.abs(found.trail[i][1] - found.trail[i - 1][1])).toBeLessThanOrEqual(1);
    }
    // born in the yellow start area, on the left
    expect(found.trail[0][0]).toBeLessThan(MAZE_SIZE * 0.12);
    expect(found.reachedAt).toBeGreaterThanOrEqual(1);
    expect(found.reachedAt).toBeLessThanOrEqual(MAZE_STEPS);
  });

  test("its copies start in the start area with its genome, unchanged", () => {
    const controller = new WorldController(startUpScenarioSimulationData);
    const sim = evolutionSimulationData(controller, mazeOverrides({ maze: "easy" }));
    sim.startGenomes = Array.from({ length: 12 }, () => new Genome(best!.genes.slice()));
    controller.startGeneration(sim, true);
    controller.pause();
    const creatures = controller.generations.currentCreatures;
    expect(creatures).toHaveLength(12);
    for (const creature of creatures) {
      expect(creature.brain.genome.genes).toEqual(best!.genes);
      expect(creature.position[0]).toBeLessThan(MAZE_SIZE * 0.12);
    }
  });
});
