import { runHeadlessJob } from "@/simulation/headless/headlessJob";
import { overridesFromAssignments, parseSeeds } from "@/simulation/headless/headlessOutput";

/* the launcher page (/headless): what its form reads and what its worker runs */

const small = {
  worldControllerData: { size: 20, stepsPerGen: 5 },
  worldGenerationsData: { initialPopulation: 10 },
};

describe("launcher helpers", () => {
  test("parseSeeds reads seeds and ranges, without repeats", () => {
    expect(parseSeeds("1-3, 7, 2")).toEqual([1, 2, 3, 7]);
    expect(() => parseSeeds("")).toThrow("no seed");
    expect(() => parseSeeds("5-2")).toThrow("backwards");
    expect(() => parseSeeds("a")).toThrow("not a seed");
    expect(() => parseSeeds("1-1000", 10)).toThrow("at most 10");
  });

  test("overridesFromAssignments reads path=value lines as --set does", () => {
    expect(overridesFromAssignments(["a.b=5", "a.c = true", "d=text", "a.b=6"]))
      .toEqual({ a: { b: 6, c: true }, d: "text" });
    expect(() => overridesFromAssignments(["nothing"])).toThrow("<path>=<value>");
  });
});

describe("runHeadlessJob", () => {
  beforeEach(() => {
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("gives the files of the runner, and final.sim of a run from a .sim base", async () => {
    const rows: number[] = [];
    const first = await runHeadlessJob({ name: "a", base: "startup", generations: 2, overrides: small, seed: 1 }, (row) => rows.push(row.generation));
    expect(rows).toEqual([1, 2]);
    expect(first.summary).toMatchObject({ name: "a", status: "completed", seed: 1, generationsRun: 2 });
    expect(first.files.generations.split("\n")[0]).toContain("maxFitnessValue");
    expect(first.files.logZip).toBeUndefined();

    const resumed = await runHeadlessJob(
      { name: "b", base: { name: "a final.sim", text: first.files.final }, resume: true, generations: 1, seed: 2 }, () => {},
    );
    expect(resumed.summary).toMatchObject({ base: "a final.sim", resume: true, finalGeneration: 4 });
  });

  test("an aborted signal stops the run with its files", async () => {
    const controller = new AbortController();
    const result = await runHeadlessJob({ name: "c", base: "startup", generations: 1e6, overrides: small, seed: 1 },
      (row) => { if (row.generation === 2) controller.abort(); }, controller.signal);
    expect(result.summary.status).toBe("stopped");
    expect(result.summary.generationsRun).toBe(2);
    expect(JSON.parse(result.files.final).worldControllerData).toBeDefined();
  });
});
