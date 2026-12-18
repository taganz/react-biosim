import { runHeadless } from "@/simulation/headless/runHeadless";
import { measureSpeciation, speciationOverrides } from "@/simulation/aula/speciationScenario";
import { runGenerations } from "./support/runGenerations";

/*
The classroom page about speciation (/aula/especies): one species split by a mountain into two halves
that stop sharing genes, while without the mountain the halves stay alike.
*/

const RUN_TIMEOUT = 120000;

describe("speciation", () => {
  beforeEach(() => {
    (globalThis as Record<string, unknown>).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("the overrides only use settings that exist", async () => {
    for (const barrier of ["mountain", "none"] as const) {
      for (const environments of ["different", "same"] as const) {
        const result = await runHeadless({ base: "startup", generations: 1, overrides: speciationOverrides({ barrier, environments }), seed: 1 });
        expect(result.unknownKeys).toEqual([]);
      }
    }
  }, RUN_TIMEOUT);

  test("with the mountain and different environments, the halves stop sharing genes", async () => {
    const scores = await runGenerations(speciationOverrides({ barrier: "mountain", environments: "different" }), 1, 30, measureSpeciation);
    expect(scores[0].sharedPercent).toBe(100);
    expect(scores[29].sharedPercent).toBeLessThan(20);
    expect(scores[29].survivalPercent).toBeGreaterThan(60);
  }, RUN_TIMEOUT);

  test("without the mountain, the halves keep sharing most genes", async () => {
    const scores = await runGenerations(speciationOverrides({ barrier: "none", environments: "same" }), 1, 30, measureSpeciation);
    expect(scores[29].sharedPercent).toBeGreaterThan(60);
  }, RUN_TIMEOUT);
});
