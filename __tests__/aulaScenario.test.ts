import WorldController from "@/simulation/world/WorldController";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { serializeSimulationData } from "@/simulation/serialization/formatters/simulationDataSerialization";
import {
  AULA_DEFAULT_OPTIONS, aulaBuiltInBase, aulaSimulationData, aulaSpecies, applyAulaOptions, countAula, readAulaBase,
} from "@/simulation/aula/aulaScenario";

/* the classroom page (/aula/ecosistema) starts from a saved simulation and scales it with its three settings */

describe("classroom scenario", () => {
  let worldController: WorldController;

  beforeEach(() => {
    jest.useFakeTimers();
    // WorldController schedules with window.setTimeout
    (globalThis as Record<string, unknown>).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    worldController = new WorldController(startUpScenarioSimulationData);
  });
  afterEach(() => {
    worldController.pause();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const kinds = (species: ReturnType<typeof aulaSpecies>) =>
    Object.fromEntries(species.map((entry) => [entry.kind, entry.count]));

  test("the species of the built-in scenario are told apart by their genes", () => {
    const base = aulaBuiltInBase(worldController);
    expect(kinds(aulaSpecies(base))).toEqual({ plants: 300, herbivores: 90, carnivores: 8 });
  });

  test("the settings scale the animals of generation 1 and the water", () => {
    const base = aulaBuiltInBase(worldController);
    const scaled = applyAulaOptions(base, { carnivores: "many", herbivores: "few", rain: "high" });
    expect(kinds(aulaSpecies(scaled))).toEqual({ plants: 300, herbivores: 30, carnivores: 30 });
    expect(scaled.worldGenerationsData.initialPopulation).toBe(360);
    expect(scaled.waterData.waterTotalPerCell).toBe(base.waterData.waterTotalPerCell * 2);
    expect(scaled.waterData.waterRainMaxPerCell).toBe(base.waterData.waterRainMaxPerCell * 2);

    const noCarnivores = applyAulaOptions(base, { ...AULA_DEFAULT_OPTIONS, carnivores: "none" });
    expect(kinds(aulaSpecies(noCarnivores))).toEqual({ plants: 300, herbivores: 90, carnivores: 0 });
  });

  test("a run starts with those creatures and a new seed every time", () => {
    const base = { ...aulaBuiltInBase(worldController) };
    base.worldControllerData = { ...base.worldControllerData, seed: 7 };
    const sim = aulaSimulationData(worldController, base, { carnivores: "none", herbivores: "normal", rain: "normal" });
    expect(sim.worldControllerData.seed).toBeUndefined();
    worldController.startRun(sim);
    worldController.pause();
    const counts = countAula(worldController);
    expect(counts.carnivores).toBe(0);
    expect(counts.herbivores).toBeGreaterThan(0);
    expect(counts.plants).toBeGreaterThan(counts.herbivores);
  });

  test("a file saved by the app in the middle of a run is a base with the same species", () => {
    const base = aulaBuiltInBase(worldController);
    worldController.startRun(aulaSimulationData(worldController, base, AULA_DEFAULT_OPTIONS));
    worldController.pause();
    // as Files -> Save writes it, with the creatures of the run
    const text = JSON.stringify(serializeSimulationData(worldController));
    const read = readAulaBase(text);
    expect(kinds(aulaSpecies(read))).toEqual({ plants: 300, herbivores: 90, carnivores: 8 });
    // its run is left out: a run of the page always starts from generation 1
    const scaled = applyAulaOptions(read, AULA_DEFAULT_OPTIONS);
    expect(scaled.species).toBeUndefined();
    expect(scaled.cellWater).toBeUndefined();
  });

  test("a file whose generation 1 is not made of its species is refused", () => {
    const base = aulaBuiltInBase(worldController);
    const other = { ...base, worldGenerationsData: { ...base.worldGenerationsData, populationStrategy: "AsexualRandomPopulation" } };
    expect(() => readAulaBase(JSON.stringify(other))).toThrow(/Lab Species/);
    expect(() => readAulaBase("not json")).toThrow();
  });
});
