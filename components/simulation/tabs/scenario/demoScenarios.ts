import { LoadAction } from "@/hooks/useSimulationLoader";

// the demo scenarios: .sim files plus an index that lists them in the order of the menu
export const DEMO_SCENARIOS_DIR = "./demo-scenarios/";
export const DEMO_SCENARIOS_INDEX = "scenarios.json";

export type DemoScenario = {
  // name of the .sim file inside DEMO_SCENARIOS_DIR
  file: string;
  // text shown in the menu
  description: string;
  // startRun (default): start from generation 1, resumeRun: continue from the saved generation
  action: LoadAction;
};

// Checks the index read from scenarios.json and fills in the default action
export function parseDemoScenarioIndex(data: unknown): DemoScenario[] {
  if (!Array.isArray(data)) throw new Error("the scenario list is not an array.");
  return data.map((entry, index) => {
    const position = `entry ${index + 1} of the scenario list`;
    if (typeof entry !== "object" || entry === null) throw new Error(`${position} is not an object.`);
    const { file, description, action = "startRun" } = entry as Record<string, unknown>;
    if (typeof file !== "string" || file === "") throw new Error(`${position} has no file.`);
    if (typeof description !== "string" || description === "") throw new Error(`${position} has no description.`);
    if (action !== "startRun" && action !== "resumeRun") {
      throw new Error(`${position} has an unknown action "${String(action)}" (use startRun or resumeRun).`);
    }
    return { file, description, action };
  });
}

export function demoScenarioUrl(file: string): string {
  return DEMO_SCENARIOS_DIR + encodeURIComponent(file);
}

export async function fetchDemoScenarios(): Promise<DemoScenario[]> {
  const response = await fetch(demoScenarioUrl(DEMO_SCENARIOS_INDEX));
  if (!response.ok) throw new Error(`the scenario list was not found (HTTP ${response.status}).`);
  return parseDemoScenarioIndex(await response.json());
}
