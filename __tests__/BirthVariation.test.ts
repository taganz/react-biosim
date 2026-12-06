import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import { birthVariation, BIRTH_VARIATION_MAX, BIRTH_VARIATION_MISSING } from "@/simulation/creature/birthVariation";
import serializeSpecies, { deserializeSpecies } from "@/simulation/serialization/formatters/speciesSerialization";
import { isAnimal } from "@/simulation/creature/genus";

function makeWorld(variation: number | undefined): WorldController {
  const worldControllerData = { ...TEST_SIMULATION_DATA.worldControllerData, size: 20, BIRTH_VARIATION: variation };
  if (variation === undefined) delete worldControllerData.BIRTH_VARIATION;
  const simulationData: SimulationData = {
    ...TEST_SIMULATION_DATA,
    worldObjects: [],
    worldControllerData,
    worldGenerationsData: { ...TEST_SIMULATION_DATA.worldGenerationsData, initialPopulation: 100, simulationType: "continuous", maxAge: 1000 },
  };
  const worldController = new WorldController(simulationData);
  worldController.startRun(simulationData);
  worldController.pause();
  return worldController;
}

function genusBirthMass(world: WorldController, animal: boolean): number {
  const data = world.simData.worldControllerData;
  return animal ? data.MASS_AT_BIRTH_ATTACK_PLANT : data.MASS_AT_BIRTH_PLANT;
}

describe("BIRTH_VARIATION", () => {
  let world: WorldController | undefined;
  beforeEach(() => {
    jest.useFakeTimers();
    // WorldController schedules with window.setTimeout
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    world?.pause();
    world = undefined;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test("missing: 0.2; kept between 0 and BIRTH_VARIATION_MAX", () => {
    expect(birthVariation({})).toBe(BIRTH_VARIATION_MISSING);
    expect(BIRTH_VARIATION_MISSING).toBe(0.2);
    expect(birthVariation({ BIRTH_VARIATION: -1 })).toBe(0);
    expect(birthVariation({ BIRTH_VARIATION: 5 })).toBe(BIRTH_VARIATION_MAX);
    expect(birthVariation({ BIRTH_VARIATION: NaN })).toBe(BIRTH_VARIATION_MISSING);
  });

  test("0: every creature has the maximum age and birth mass of the settings", () => {
    world = makeWorld(0);
    for (const creature of world.generations.currentCreatures) {
      expect(creature.maxAge).toBe(1000);
      expect(creature.massAtBirth).toBe(genusBirthMass(world!, isAnimal(creature.genus)));
    }
  });

  test("0.3: maximum age and birth mass within ±30%, drawn independently, and the maximum mass follows", () => {
    world = makeWorld(0.3);
    const creatures = world.generations.currentCreatures;
    const data = world.simData.worldControllerData;
    for (const creature of creatures) {
      expect(creature.maxAge).toBeGreaterThanOrEqual(700);
      expect(creature.maxAge).toBeLessThanOrEqual(1300);
      const ratio = creature.massAtBirth / genusBirthMass(world!, isAnimal(creature.genus));
      expect(ratio).toBeGreaterThanOrEqual(0.7);
      expect(ratio).toBeLessThanOrEqual(1.3);
      expect(creature._mass._maxMass).toBeCloseTo(creature.massAtBirth * data.MASS_MAX_MULTIPLE_MASS_AT_BIRT);
      expect(creature.maxAgeFactor).not.toBeCloseTo(ratio, 6);
    }
    expect(new Set(creatures.map((c) => c.massAtBirth)).size).toBeGreaterThan(2);
  });

  test("a loaded creature keeps its birth mass and the maximum mass that goes with it", () => {
    world = makeWorld(0.3);
    const saved = serializeSpecies(world);
    const data = world.simData.worldControllerData;
    const loaded = deserializeSpecies(world, saved).flatMap((species) => species.creatures);
    const savedMasses = saved.flatMap((species) => species.creatures.map((c) => c.massAtBirth));
    expect(loaded.map((c) => c.massAtBirth).sort()).toEqual(savedMasses.sort());
    for (const creature of loaded) {
      expect(creature._mass._maxMass).toBeCloseTo(creature.massAtBirth * data.MASS_MAX_MULTIPLE_MASS_AT_BIRT);
    }
  });
});
