import fs from "node:fs";
import path from "node:path";
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { aulaSpecies, countAula, readAulaBase } from "@/simulation/aula/aulaScenario";
import {
  OASIS_TUNING, applyDrought, applyOasisOptions, countByOasis, oasesOf, oasisMap, oasisSimulationData,
} from "@/simulation/aula/oasisScenario";

/*
The page about deserts and oases (/aula/oasis) runs the food chain of /aula/ecosistema in a world where it rains
only on the oases, and a drought shrinks them during the run.
*/

describe("desert and oases scenario", () => {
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

  /** runs a number of steps, calling atStep after each one */
  async function run(steps: number, atStep?: (step: number) => void) {
    let done = 0;
    worldController.events.addEventListener(WorldEvents.endStep, () => {
      done++;
      atStep?.(done);
      if (done === steps) worldController.pause();
    });
    worldController.resume();
    while (done < steps) await jest.advanceTimersByTimeAsync(100);
  }

  /** a sim of the page that runs one step per timer, so that the steps can be counted */
  function start(options: Parameters<typeof oasisSimulationData>[2]) {
    const sim = oasisSimulationData(worldController, base, options, 1);
    sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 1, pauseBetweenGenerations: 0, immediateSteps: 1 };
    worldController.startRun(sim, undefined, true, true);
  }

  /** whether a cell is inside an oasis of a setting, with the drought or not */
  const inOasis = (x: number, y: number, oases: Parameters<typeof oasesOf>[0], scale = 1) => {
    const size = worldController.size;
    return oasesOf(oases).some((o) => Math.hypot((x + 0.5) / size - o.x, (y + 0.5) / size - o.y) <= (o.diameter * scale) / 2);
  };

  test("who lives sets the kinds of generation 1, all born in the oases", () => {
    const plants = kinds(aulaSpecies(applyOasisOptions(base, { oases: "large", life: "plants" })));
    expect(plants.plants).toBeGreaterThan(0);
    expect(plants.herbivores).toBe(0);
    expect(plants.carnivores).toBe(0);
    const herbivores = kinds(aulaSpecies(applyOasisOptions(base, { oases: "large", life: "herbivores" })));
    expect(herbivores.herbivores).toBeGreaterThan(0);
    expect(herbivores.carnivores).toBe(0);
    const all = applyOasisOptions(base, { oases: "four", life: "all" });
    expect(kinds(aulaSpecies(all)).carnivores).toBeGreaterThan(0);
    for (const entry of all.constants?.POPULATION_DEFAULT_SPECIES ?? []) {
      if (entry.generation1) expect(entry.zone).toBe(1);
    }
    // the small oasis starts with a quarter, so that they fit in it
    const large = applyOasisOptions(base, { oases: "large", life: "all" }).worldGenerationsData.initialPopulation;
    const small = applyOasisOptions(base, { oases: "small", life: "all" }).worldGenerationsData.initialPopulation;
    expect(all.worldGenerationsData.initialPopulation).toBe(large);
    expect(small).toBeCloseTo(large / 4, -1);
  });

  test("generation 1 is born inside the oases, also in the small one", () => {
    for (const oases of ["large", "four", "small"] as const) {
      start({ oases, life: "all" });
      const outside = worldController.generations.currentCreatures.filter((creature) =>
        !inOasis(creature.position[0], creature.position[1], oases));
      expect(outside).toHaveLength(0);
    }
  });

  test("it rains only on the oases: one rain area each, the large one as much as the four small ones", () => {
    for (const oases of ["large", "four", "small"] as const) {
      const saved = applyOasisOptions(base, { oases, life: "all" });
      expect(saved.waterData.rainType).toBe("rainTypeZones");
      const rain = saved.worldObjects.filter((object) => object.type === "EllipseRainArea");
      expect(rain).toHaveLength(oasesOf(oases).length);
      // no rock, and no rain area of the base
      expect(saved.worldObjects.every((object) => ["EllipseRainArea", "RectangleSpawnArea"].includes(object.type))).toBe(true);
      expect(saved.worldControllerData.ACTION_COSTS?.Photosynthesis).toBe(OASIS_TUNING.plantUpkeep);
    }
    const area = (oases: Parameters<typeof oasesOf>[0]) => oasesOf(oases).reduce((sum, o) => sum + o.diameter ** 2, 0);
    expect(area("four")).toBeCloseTo(area("large"));
    expect(area("small")).toBeCloseTo(area("large") / 4);
    // the drought halves the width of every oasis
    const drought = oasisMap("four", true).filter((object) => object.type === "EllipseRainArea");
    expect(drought[0].data.width).toBeCloseTo(oasesOf("four")[0].diameter * OASIS_TUNING.drought);
  });

  test("plants grow only in and around the oases, and the drought dries the rest", async () => {
    start({ oases: "large", life: "plants" });
    await run(300);
    const plantsInDesert = () => worldController.generations.currentCreatures.filter((creature) =>
      creature.isAlive && !inOasis(creature.position[0], creature.position[1], "large", 1.25)).length;
    expect(countAula(worldController).plants).toBeGreaterThan(1000);
    // the seeds that fall in the desert stay near the edge
    expect(plantsInDesert()).toBe(0);
    const before = countAula(worldController).plants;

    // the drought announces the changed world (initializeWorld), but keeps the run and its plants
    applyDrought(worldController, "large");
    await run(800);
    // a quarter of the oasis is left: most plants dried up, and none is far from it
    const after = countAula(worldController).plants;
    expect(after).toBeLessThan(before * 0.6);
    expect(after).toBeGreaterThan(0);
    const wetOutside = worldController.generations.currentCreatures.filter((creature) =>
      creature.isAlive && !inOasis(creature.position[0], creature.position[1], "large", OASIS_TUNING.drought * 1.5)).length;
    expect(wetOutside).toBeLessThan(after * 0.2);
  }, 120000);

  test("countByOasis counts each kind near each oasis", async () => {
    start({ oases: "four", life: "all" });
    const total = countAula(worldController);
    const byOasis = countByOasis(worldController, "four");
    expect(byOasis).toHaveLength(4);
    // generation 1 is born inside the oases, so every living thing counts in one
    for (const kind of ["plants", "herbivores", "carnivores"] as const) {
      expect(byOasis.reduce((sum, oasis) => sum + oasis[kind], 0)).toBe(total[kind]);
      expect(byOasis.every((oasis) => oasis[kind] > 0)).toBe(true);
    }
  });
});
