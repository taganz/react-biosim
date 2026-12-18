import WorldController from "@/simulation/world/WorldController";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { runHeadless } from "@/simulation/headless/runHeadless";
import { evolutionSimulationData } from "@/simulation/aula/evolutionScenarios";
import { DRIFT_KINDS, DRIFT_POPULATION, driftColor, driftOverrides, measureDrift } from "@/simulation/aula/driftScenario";
import RandomSelection from "@/simulation/generations/selection/RandomSelection";
import { selectionMap } from "@/simulation/generations/selection/selectionMethodOptions";
import { runGenerations } from "./support/runGenerations";

/*
The classroom page about genetic drift (/aula/deriva) and the Random selection method it uses: half
of the creatures, drawn at random, have children, so with a small population one colour is soon left
alone, while with a safe zone the red ones, which go west, always win.
*/

const RUN_TIMEOUT = 60000;

describe("genetic drift", () => {
  beforeEach(() => {
    (globalThis as Record<string, unknown>).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("Random keeps half of the living creatures, drawn at random", () => {
    expect(selectionMap.RandomSelection().name).toBe("RandomSelection");
    const creatures = Array.from({ length: 20 }, (_, i) => ({ id: i, isAlive: i !== 3 }));
    const generations = {
      selectableCreatures: creatures,
      startCount: 20,
      worldController: { simData: { constants: { RANDOM_SELECTION_SURVIVORS: 0.5 } } },
    };
    const { survivors, fitnessMaxValue } = new RandomSelection().getSurvivors(generations as never);
    expect(survivors).toHaveLength(10);
    expect(survivors.every((creature) => (creature as unknown as { isAlive: boolean }).isAlive)).toBe(true);
    expect(new Set(survivors).size).toBe(10);
    expect(fitnessMaxValue).toBe(50);
  });

  test("the overrides only use settings that exist", async () => {
    for (const selection of ["random", "zone"] as const) {
      const result = await runHeadless({ base: "startup", generations: 1, overrides: driftOverrides({ population: "small", selection }), seed: 1 });
      expect(result.unknownKeys).toEqual([]);
    }
  }, RUN_TIMEOUT);

  test("generation 1 has a quarter of each colour", () => {
    const controller = new WorldController(startUpScenarioSimulationData);
    controller.startRun(evolutionSimulationData(controller, driftOverrides({ population: "medium", selection: "random" }), 1), undefined, true, true);
    const creatures = controller.generations.currentCreatures;
    expect(creatures).toHaveLength(DRIFT_POPULATION.medium);
    const score = measureDrift(controller);
    for (const kind of DRIFT_KINDS) expect(score[kind.key]).toBe(25);
    expect(new Set(creatures.map(driftColor))).toEqual(new Set(DRIFT_KINDS.map((kind) => kind.color)));
  });

  test("drawn at random, a small population ends with one colour", async () => {
    const scores = await runGenerations(driftOverrides({ population: "small", selection: "random" }), 1, 40, measureDrift);
    expect(scores[0].kindsLeft).toBe(4);
    expect(scores[scores.length - 1].kindsLeft).toBe(1);
  }, RUN_TIMEOUT);

  test("with the safe zone the red ones win", async () => {
    const scores = await runGenerations(driftOverrides({ population: "small", selection: "zone" }), 2, 8, measureDrift);
    expect(scores[scores.length - 1].red).toBe(100);
  }, RUN_TIMEOUT);
});
