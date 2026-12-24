import fs from "node:fs";
import path from "node:path";
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { aulaSpecies, countAula, readAulaBase } from "@/simulation/aula/aulaScenario";
import { GROWTH_START, GROWTH_TUNING, applyGrowthOptions, growthSimulationData } from "@/simulation/aula/growthScenario";

/*
The page about population growth (/aula/poblaciones) starts from the scenario of /aula/ecosistema without
carnivores, with a few or many plants (and herbivores), and with a share of its water.
*/

describe("population growth scenario", () => {
  let worldController: WorldController;
  const base = readAulaBase(fs.readFileSync(path.join(__dirname, "../public/aula/escenario.sim"), "utf8"));

  beforeEach(() => {
    jest.useFakeTimers();
    (globalThis as Record<string, unknown>).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    worldController = new WorldController(startUpScenarioSimulationData);
  });
  afterEach(() => {
    worldController.pause();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const kinds = (species: ReturnType<typeof aulaSpecies>) => {
    const counts: Record<string, number> = {};
    for (const entry of species) counts[entry.kind] = (counts[entry.kind] ?? 0) + entry.count;
    return counts;
  };

  test("only plants, or plants and herbivores, never carnivores", () => {
    const plants = applyGrowthOptions(base, { life: "plants", rain: "normal", start: "few" });
    expect(kinds(aulaSpecies(plants))).toEqual({ plants: GROWTH_START.few.plants, herbivores: 0, carnivores: 0 });
    const both = applyGrowthOptions(base, { life: "herbivores", rain: "normal", start: "many" });
    expect(kinds(aulaSpecies(both))).toEqual({
      plants: GROWTH_START.many.plants, herbivores: GROWTH_START.many.herbivores, carnivores: 0,
    });
    expect(both.worldGenerationsData.initialPopulation).toBe(GROWTH_START.many.plants + GROWTH_START.many.herbivores);
  });

  test("the rain sets the water of the world, and plants keep all the water they take", () => {
    for (const rain of ["low", "normal", "high"] as const) {
      const saved = applyGrowthOptions(base, { life: "plants", rain, start: "few" });
      expect(saved.waterData.waterTotalPerCell).toBeCloseTo(base.waterData.waterTotalPerCell * GROWTH_TUNING.rain[rain]);
      expect(saved.waterData.waterRainMaxPerCell).toBeCloseTo(base.waterData.waterRainMaxPerCell * GROWTH_TUNING.rain[rain]);
      expect(saved.worldControllerData.ASSIMILATION_EFFICIENCY?.plant?.photosynthesis).toBe(GROWTH_TUNING.plantEfficiency);
      // the animals' are the base's
      expect(saved.worldControllerData.ASSIMILATION_EFFICIENCY?.animal_small)
        .toEqual(base.worldControllerData.ASSIMILATION_EFFICIENCY?.animal_small);
    }
    expect(GROWTH_TUNING.rain.low).toBeLessThan(GROWTH_TUNING.rain.normal);
    expect(GROWTH_TUNING.rain.normal).toBeLessThan(GROWTH_TUNING.rain.high);
  });

  test("a few plants grow into many", async () => {
    const sim = growthSimulationData(worldController, base, { life: "plants", rain: "high", start: "few" }, 1);
    // one step per timer, so that the steps can be counted
    sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 1, pauseBetweenGenerations: 0, immediateSteps: 1 };
    let steps = 0;
    worldController.events.addEventListener(WorldEvents.endStep, () => {
      if (++steps === 300) worldController.pause();
    });
    worldController.startRun(sim, undefined, true, true);
    expect(countAula(worldController)).toEqual({ plants: GROWTH_START.few.plants, herbivores: 0, carnivores: 0 });
    worldController.resume();
    while (steps < 300) await jest.advanceTimersByTimeAsync(100);
    const counts = countAula(worldController);
    expect(counts.plants).toBeGreaterThan(GROWTH_START.few.plants * 20);
    expect(counts.carnivores).toBe(0);
    // it steps 300 days of a 100 x 100 world: past Jest's 5 s when every suite runs in parallel
  }, 60000);
});
