import WorldController from "@/simulation/world/WorldController";
import { ATTACK_MARK_STEPS, attackMarkOpacity, massLevel } from "@/simulation/world/creatureDetails";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { SimulationData } from "@/simulation/SimulationData";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { cloneTestSimulationData } from "./support/testSimulationData";

const at = (currentGen: number, currentStep: number) => ({ currentGen, currentStep, stepsPerGen: 300 });

describe("attackMarkOpacity", () => {
  test("fades out over the steps after the attack", () => {
    const attacker = { lastAttackGen: 2, lastAttackStep: 50 };
    expect(attackMarkOpacity(attacker, at(2, 50), false)).toBe(1);
    expect(attackMarkOpacity(attacker, at(2, 51), false)).toBeLessThan(1);
    expect(attackMarkOpacity(attacker, at(2, 50 + ATTACK_MARK_STEPS), false)).toBe(0);
  });

  test("is 0 for a creature that never attacked", () => {
    expect(attackMarkOpacity({ lastAttackGen: null, lastAttackStep: 0 }, at(1, 1), true)).toBe(0);
  });
});

describe("a creature of the world", () => {
  function world() {
    const data = cloneTestSimulationData();
    data.worldObjects = [];
    data.worldControllerData.size = 5;
    data.worldGenerationsData.initialPopulation = 0;
    return new WorldController(data);
  }

  test("massLevel goes from the mass it starves at to its maximum, and is null without metabolism", () => {
    const creature = world().generations.newCreature([1, 1], true);
    const mass = creature._mass;
    mass._metabolismEnabled = false;
    expect(massLevel(creature)).toBeNull();
    mass._metabolismEnabled = true;
    mass._mass = mass._maxMass;
    expect(massLevel(creature)).toBe(1);
    mass._mass = mass._minMass;
    expect(massLevel(creature)).toBe(0);
  });

  test("an attack on an empty cell is recorded as a miss", () => {
    const controller = world();
    const creature = controller.generations.newCreature([1, 1], true);
    creature.attack(1, "E");
    expect(creature.lastAttackGen).toBe(controller.currentGen);
    expect(creature.lastAttackStep).toBe(controller.currentStep);
    expect(creature.lastAttackCell).toEqual([2, 1]);
    expect(creature.lastAttackBit).toBe(false);
  });
});

describe("stepOnce", () => {
  let controller: WorldController;
  let steps: number;
  let redraws: number;

  beforeEach(() => {
    jest.useFakeTimers();
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    // not cloned: a clone loses the methods of the population strategy
    const data: SimulationData = {
      ...startUpScenarioSimulationData,
      worldControllerData: {
        ...startUpScenarioSimulationData.worldControllerData,
        size: 20, stepsPerGen: 3, pauseBetweenSteps: 10, pauseBetweenGenerations: 0, immediateSteps: 1,
      },
      worldGenerationsData: { ...startUpScenarioSimulationData.worldGenerationsData, initialPopulation: 10 },
    };
    controller = new WorldController(data);
    controller.startRun(data);
    controller.pause();
    steps = 0;
    redraws = 0;
    controller.events.addEventListener(WorldEvents.endStep, () => steps++);
    controller.events.addEventListener(WorldEvents.redraw, () => redraws++);
  });

  afterEach(() => {
    controller.pause();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("runs one step and stays paused", async () => {
    await jest.advanceTimersByTimeAsync(0);
    await controller.stepOnce();
    await jest.advanceTimersByTimeAsync(200);
    expect(steps).toBe(1);
    expect(controller.isPaused).toBe(true);
  });

  test("pauses a running simulation, and Play goes on with one loop", async () => {
    controller.resume();
    await jest.advanceTimersByTimeAsync(0);
    await controller.stepOnce();
    const before = steps;
    await jest.advanceTimersByTimeAsync(100);
    expect(steps).toBe(before);
    controller.resume();
    await jest.advanceTimersByTimeAsync(100);
    // one step at once and one every 10 ms
    expect(steps - before).toBeLessThanOrEqual(11);
    expect(steps).toBeGreaterThan(before);
  });

  test("redraws each step also with Immediate steps above 1", async () => {
    await jest.advanceTimersByTimeAsync(0);
    controller.setSpeed(0, 0, 200);
    await controller.stepOnce();
    expect(redraws).toBe(1);
  });

  test("goes from one generation to the next", async () => {
    await jest.advanceTimersByTimeAsync(0);
    const gen = controller.currentGen;
    for (let i = 0; i < 3; i++) await controller.stepOnce();
    expect(controller.currentGen).toBe(gen + 1);
    expect(controller.isPaused).toBe(true);
  });
});
