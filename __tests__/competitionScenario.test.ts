import { runHeadless } from "@/simulation/headless/runHeadless";
import { competitionOverrides, measureCompetition } from "@/simulation/aula/competitionScenario";
import { runGenerations } from "./support/runGenerations";

/*
The classroom page about competition (/aula/competencia): two species that need the same food, one
faster, cannot live together; with different food both stay.
*/

const RUN_TIMEOUT = 120000;

describe("competition", () => {
  beforeEach(() => {
    (globalThis as Record<string, unknown>).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("the overrides only use settings that exist", async () => {
    for (const food of ["same", "different"] as const) {
      const result = await runHeadless({ base: "startup", generations: 1, overrides: competitionOverrides({ food, speed: "blue" }), seed: 1 });
      expect(result.unknownKeys).toEqual([]);
    }
  }, RUN_TIMEOUT);

  test("generation 1 is half of each species", async () => {
    const [first] = await runGenerations(competitionOverrides({ food: "same", speed: "blue" }), 1, 1, measureCompetition);
    expect(first.blue).toBe(50);
    expect(first.orange).toBe(50);
  }, RUN_TIMEOUT);

  test("with the same food the slower orange ones disappear", async () => {
    const scores = await runGenerations(competitionOverrides({ food: "same", speed: "blue" }), 1, 30, measureCompetition);
    expect(scores[29].orange).toBe(0);
    expect(scores[29].blue).toBe(100);
  }, RUN_TIMEOUT);

  test("with different food both species stay", async () => {
    const scores = await runGenerations(competitionOverrides({ food: "different", speed: "blue" }), 1, 30, measureCompetition);
    expect(scores.every((score) => score.orange > 0 && score.blue > 0)).toBe(true);
  }, RUN_TIMEOUT);
});
