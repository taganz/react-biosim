import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import WorldController from "@/simulation/world/WorldController";
import { RestartCriterion } from "@/simulation/world/WorldControllerData";
import { TrophicLevel } from "@/simulation/creature/genus";

/* worldControllerData.restartWhen: the run starts again from generation 1 when what it names dies out */

describe("restart criterion", () => {
  let worldController: WorldController;

  beforeEach(() => {
    jest.useFakeTimers();
    // WorldController schedules with window.setTimeout
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    worldController.pause();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  // the classic model (no metabolism): nobody dies, so only the levels set below decide
  function start(restartWhen?: RestartCriterion) {
    const sim = {
      ...TEST_SIMULATION_DATA,
      worldObjects: [],
      worldControllerData: {
        ...TEST_SIMULATION_DATA.worldControllerData,
        size: 20, stepsPerGen: 100, pauseBetweenSteps: 0, immediateSteps: 1, pauseBetweenGenerations: 0,
        restartWhen,
      },
      worldGenerationsData: { ...TEST_SIMULATION_DATA.worldGenerationsData, initialPopulation: 20 },
    };
    worldController = new WorldController(sim);
    worldController.startRun(sim);
    worldController.pause();
  }

  // the population as made of these trophic levels, in turn. The level says which place of its
  // cell a creature takes (plant or animal), so it leaves the grid while it changes. A step may
  // have moved an animal onto a plant's cell: if that plant becomes an animal, it goes to a free cell
  function setLevels(...levels: TrophicLevel[]) {
    const grid = worldController.grid;
    const creatures = worldController.generations.currentCreatures;
    creatures.forEach((creature) => grid.removeCreature(creature));
    creatures.forEach((creature, i) => {
      (creature as any)._trophicLevel = levels[i % levels.length];
      if (!grid.hasRoom(creature.position[0], creature.position[1], creature.inAnimalSlot)) {
        creature.position = freeCell(creature.inAnimalSlot);
      }
      if (!grid.addCreature(creature)) throw new Error("setLevels: no room for the creature");
    });
  }

  function freeCell(animal: boolean): [number, number] {
    const grid = worldController.grid;
    for (let x = 0; x < grid.size; x++) {
      for (let y = 0; y < grid.size; y++) {
        if (grid.hasRoom(x, y, animal)) return [x, y];
      }
    }
    throw new Error("freeCell: the grid is full");
  }

  async function step(): Promise<string> {
    const runId = (worldController as any)._runId;
    const result = (worldController as any).runStep(runId);
    // the restart waits four seconds
    await jest.advanceTimersByTimeAsync(4000);
    return result;
  }

  test("files without it restart only on extinction", async () => {
    start(undefined);
    expect(worldController.restartWhen).toBe("extinct");
    setLevels("plant", "animal_small", "animal_large");
    expect(await step()).toBe("continue");
    setLevels("plant");
    expect(await step()).toBe("continue");
  });

  test("noAnimals restarts when the last animal is gone", async () => {
    start("noAnimals");
    setLevels("plant", "animal_small");
    expect(await step()).toBe("continue");
    setLevels("plant", "animal_large");
    expect(await step()).toBe("continue");
    setLevels("plant", "unknown");
    expect(await step()).toBe("restarted");
    expect(worldController.currentStep).toBe(1);
  });

  test("noLargeAnimals restarts when the last large animal is gone", async () => {
    start("noLargeAnimals");
    setLevels("plant", "animal_small", "animal_large");
    expect(await step()).toBe("continue");
    setLevels("plant", "animal_small");
    expect(await step()).toBe("restarted");
  });

  test("a run that never had those animals is not restarted", async () => {
    start("noLargeAnimals");
    setLevels("plant", "animal_small");
    expect(await step()).toBe("continue");
    expect(await step()).toBe("continue");
  });

  test("Simulation tab: a change applies at once and is saved in simData", async () => {
    start(undefined);
    setLevels("plant", "animal_small");
    expect(await step()).toBe("continue");
    const simData = worldController.setRunOptions({ restartWhen: "noAnimals" });
    expect(simData.worldControllerData.restartWhen).toBe("noAnimals");
    setLevels("plant");
    expect(await step()).toBe("restarted");
    // the restart keeps the criterion
    expect(worldController.restartWhen).toBe("noAnimals");
  });

  test("automatic restarts are counted until the user starts or loads a run", async () => {
    start("noAnimals");
    expect(worldController.autoRestarts).toBe(0);
    for (const expected of [1, 2]) {
      setLevels("plant", "animal_small");
      expect(await step()).toBe("continue");
      setLevels("plant");
      expect(await step()).toBe("restarted");
      expect(worldController.autoRestarts).toBe(expected);
    }
    // Restart by the user
    worldController.startRun(worldController.simData);
    worldController.pause();
    expect(worldController.autoRestarts).toBe(0);
  });
});
