import { applyOverrides, GenerationRow, HeadlessResult, SimulationOverrides } from "@/simulation/headless/runHeadless";
import type { StopCondition } from "@/simulation/headless/stopCondition";

/*
 * What the headless runner reads and writes, shared by the command line (scripts/sim.ts) and the
 * launcher page (/headless), so both give the same files.
 */

function parseValue(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Overrides from "a.b=value": { a: { b: value } }. The value is read as JSON, otherwise as text. Throws if there is no "=" */
export function overridesFromAssignment(assignment: string): SimulationOverrides {
  const equals = assignment.indexOf("=");
  if (equals < 1) throw new Error(`a setting needs <path>=<value>, got "${assignment}"`);
  const keys = assignment.slice(0, equals).trim().split(".");
  return keys.reduceRight<unknown>((value, key) => ({ [key]: value }), parseValue(assignment.slice(equals + 1).trim())) as SimulationOverrides;
}

/** Overrides from several assignments, the later ones winning */
export function overridesFromAssignments(assignments: string[]): SimulationOverrides {
  return assignments.reduce<SimulationOverrides>((all, assignment) => applyOverrides(all, overridesFromAssignment(assignment)), {});
}

const CSV_COLUMNS: (keyof GenerationRow)[] = [
  "run", "generation", "startingPopulation", "survivorCount", "births", "deaths", "maxFitnessValue",
  "durationMs", "nextPopulation", "nextPlants", "nextAnimalsSmall", "nextAnimalsLarge", "nextUnknown", "filterPassedCount",
];

/** generations.csv: ";" like the log */
export function generationsCsv(rows: GenerationRow[]): string {
  return [CSV_COLUMNS.join(";"), ...rows.map((row) => CSV_COLUMNS.map((column) => row[column]).join(";"))].join("\n") + "\n";
}

function average(rows: GenerationRow[], column: keyof GenerationRow): number {
  return rows.length === 0 ? 0 : Math.round(rows.reduce((total, row) => total + row[column], 0) / rows.length * 100) / 100;
}

const round = (value: number | undefined) => value === undefined ? null : Math.round(value * 100) / 100;

export type SummaryInput = {
  name: string;
  base: string;
  resume?: boolean;
  generations: number;
  overrides?: SimulationOverrides;
  stopWhen?: StopCondition;
  files: string[];
};

/** summary.json */
export function headlessSummary(input: SummaryInput, result: HeadlessResult) {
  const wc = result.worldController;
  const tracker = result.stopTracker;
  const lastRows = result.rows.filter((row) => row.run === result.restarts).slice(-10);
  return {
    name: input.name,
    status: result.status,
    base: input.base,
    resume: input.resume ?? false,
    generationsRequested: input.generations,
    generationsRun: result.rows.length,
    finalGeneration: wc.currentGen,
    restarts: result.restarts,
    seconds: Math.round(result.seconds * 10) / 10,
    simCode: wc.simCode,
    seed: wc.seed,
    overrides: input.overrides,
    unknownOverrideKeys: result.unknownKeys,
    stop: tracker ? {
      ...input.stopWhen,
      metric: tracker.metric,
      value: round(tracker.value),
      best: round(tracker.best),
      bestGeneration: tracker.bestGeneration ?? null,
      generationsSinceImprovement: tracker.sinceImprovement,
      reachedGeneration: tracker.reachedGeneration ?? null,
    } : null,
    lastGeneration: result.rows[result.rows.length - 1] ?? null,
    last10Average: {
      startingPopulation: average(lastRows, "startingPopulation"),
      survivorCount: average(lastRows, "survivorCount"),
      births: average(lastRows, "births"),
      deaths: average(lastRows, "deaths"),
      maxFitnessValue: average(lastRows, "maxFitnessValue"),
      durationMs: average(lastRows, "durationMs"),
    },
    files: input.files,
  };
}

export type HeadlessSummary = ReturnType<typeof headlessSummary>;

/** Seeds from "1-5, 9": every number of the ranges, in order, without repeats. Throws on anything else */
export function parseSeeds(text: string, max = 256): number[] {
  const seeds: number[] = [];
  for (const part of text.split(",").map((piece) => piece.trim()).filter(Boolean)) {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!match) throw new Error(`"${part}" is not a seed or a range such as 1-5`);
    const from = Number(match[1]);
    const to = match[2] === undefined ? from : Number(match[2]);
    if (to < from) throw new Error(`the range "${part}" goes backwards`);
    if (to > 4294967295) throw new Error(`a seed goes up to 4294967295, got ${to}`);
    for (let seed = from; seed <= to; seed++) {
      if (!seeds.includes(seed)) seeds.push(seed);
      if (seeds.length > max) throw new Error(`at most ${max} seeds`);
    }
  }
  if (seeds.length === 0) throw new Error("no seed given");
  return seeds;
}
