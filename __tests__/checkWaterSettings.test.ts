import { SimulationData } from "@/simulation/SimulationData";
import { checkWaterSettings } from "@/simulation/water/checkWaterSettings";
import WorldController from "@/simulation/world/WorldController";
import { cloneTestSimulationData, TEST_SIMULATION_DATA } from "./support/testSimulationData";
import RectangleRainArea from "@/simulation/world/areas/rain/RectangleRainArea";

// size 10 (100 cells), 10 creatures of mass 1 to 6
function sim(water: Partial<SimulationData["waterData"]>, simulationType: "generational" | "continuous" = "generational"): SimulationData {
  const data: SimulationData = cloneTestSimulationData();
  data.worldObjects = [];
  data.worldControllerData.size = 10;
  data.worldControllerData.MASS_AT_BIRTH_PLANT = 1;
  data.worldControllerData.MASS_AT_BIRTH_ATTACK_PLANT = 6;
  data.worldGenerationsData.initialPopulation = 10;
  data.worldGenerationsData.simulationType = simulationType;
  data.waterData = {
    ...data.waterData,
    waterTotalPerCell: 10, waterFirstRainPerCell: 5, waterCellCapacity: 100, waterRainMaxPerCell: 5,
    ...water,
  };
  return data;
}

describe("checkWaterSettings", () => {
  test("a sine rain with a period of fewer than 4 steps: a warning", () => {
    const steps = TEST_SIMULATION_DATA.worldControllerData.stepsPerGen;
    expect(checkWaterSettings(sim({ rainType: "rainTypeSine", rainSinePeriod: 1 / steps })).warnings)
      .toEqual([expect.stringContaining("rainTypeSine")]);
    expect(checkWaterSettings(sim({ rainType: "rainTypeSine", rainSinePeriod: 4 / steps })).warnings).toEqual([]);
  });

  test("rain zones without a rain area with weight: a warning", () => {
    const data = sim({ rainType: "rainTypeZones" });
    expect(checkWaterSettings(data).warnings).toEqual([expect.stringContaining("rainTypeZones")]);
    data.worldObjects = [new RectangleRainArea(0, 0, 0.5, 0.5, true, 0)];
    expect(checkWaterSettings(data).warnings).toHaveLength(1);
    data.worldObjects = [new RectangleRainArea(0, 0, 0.5, 0.5, true, 2)];
    expect(checkWaterSettings(data).warnings).toEqual([]);
  });

  test("enough water: no errors and no warnings", () => {
    expect(checkWaterSettings(sim({}))).toMatchObject({ errors: [], warnings: [] });
  });

  test("less water than the first generation needs even with the smallest mass: an error", () => {
    const check = checkWaterSettings(sim({ waterTotalPerCell: 0.05 }));
    expect(check.errors).toHaveLength(1);
    expect(check.errors[0]).toContain("at least 10 water");
  });

  test("enough only for the lighter genera: a warning", () => {
    const check = checkWaterSettings(sim({ waterTotalPerCell: 0.5, waterFirstRainPerCell: 0, waterRainMaxPerCell: 0 }));
    expect(check.errors).toEqual([]);
    expect(check.warnings).toEqual([expect.stringContaining("up to 60 water")]);
  });

  test("first rain larger than what is left, or than the cell capacity: warnings", () => {
    expect(checkWaterSettings(sim({ waterFirstRainPerCell: 10 })).warnings)
      .toEqual([expect.stringContaining("at most 9.90 each")]);
    expect(checkWaterSettings(sim({ waterFirstRainPerCell: 5, waterCellCapacity: 2 })).warnings)
      .toEqual([expect.stringContaining("Cell water capacity")]);
  });

  test("rain max above the total: no warning, since it rains a little every step", () => {
    expect(checkWaterSettings(sim({ waterRainMaxPerCell: 20 })).warnings).toEqual([]);
    expect(checkWaterSettings(sim({ waterRainMaxPerCell: 20 }, "continuous")).warnings).toEqual([]);
  });

  test("startRun refuses the settings with the error and keeps the running world", () => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    const good = sim({});
    const worldController = new WorldController(good);
    const grid = worldController.grid;
    expect(() => worldController.startRun(sim({ waterTotalPerCell: 0.05 }))).toThrow("at least 10 water");
    expect(worldController.grid).toBe(grid);
    expect(worldController.simData).toBe(good);
    jest.restoreAllMocks();
  });
});
