import { loadViewOptions } from "@/simulation/serialization/viewOptions";

describe("loadViewOptions", () => {
  test("reads the saved options", () => {
    const saved = {
      showObjects: false, showWater: true, showRadiation: true, showMutations: false, showBittenPlants: false,
      bittenPlantsColor: "#a0b0c0",
    };
    expect(loadViewOptions(saved)).toEqual(saved);
  });

  test("leaves out missing, invalid and unknown values", () => {
    expect(loadViewOptions({ showObjects: false, showWater: "yes", other: true })).toEqual({ showObjects: false });
    expect(loadViewOptions({ bittenPlantsColor: "red" })).toEqual({});
    expect(loadViewOptions({ bittenPlantsColor: "#12345" })).toEqual({});
  });

  test("a file without view options changes nothing", () => {
    expect(loadViewOptions(undefined)).toEqual({});
    expect(loadViewOptions(null)).toEqual({});
    expect(loadViewOptions(3)).toEqual({});
  });
});
