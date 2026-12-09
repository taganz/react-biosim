import fs from "fs";
import path from "path";
import {
  DEMO_SCENARIOS_INDEX,
  demoScenarioUrl,
  parseDemoScenarioIndex,
} from "@/components/simulation/tabs/scenario/demoScenarios";

const folder = path.join(__dirname, "..", "public", "demo-scenarios");

describe("demo scenarios", () => {
  test("every entry of the index points to a file in the folder", () => {
    const index = parseDemoScenarioIndex(JSON.parse(fs.readFileSync(path.join(folder, DEMO_SCENARIOS_INDEX), "utf8")));
    expect(index.length).toBeGreaterThan(0);
    for (const scenario of index) {
      expect(fs.existsSync(path.join(folder, scenario.file))).toBe(true);
    }
  });

  test("the action defaults to startRun", () => {
    expect(parseDemoScenarioIndex([{ file: "a.sim", description: "A" }])).toEqual([
      { file: "a.sim", description: "A", action: "startRun" },
    ]);
    expect(parseDemoScenarioIndex([{ file: "a.sim", description: "A", action: "resumeRun" }])[0].action).toBe("resumeRun");
  });

  test("bad entries are rejected", () => {
    expect(() => parseDemoScenarioIndex({})).toThrow("not an array");
    expect(() => parseDemoScenarioIndex([{ description: "A" }])).toThrow("entry 1 of the scenario list has no file");
    expect(() => parseDemoScenarioIndex([{ file: "a.sim" }])).toThrow("has no description");
    expect(() => parseDemoScenarioIndex([{ file: "a.sim", description: "A", action: "run" }])).toThrow('unknown action "run"');
  });

  test("file names are escaped in the URL", () => {
    expect(demoScenarioUrl("Carlos' #1.sim")).toBe("./demo-scenarios/Carlos'%20%231.sim");
  });
});
