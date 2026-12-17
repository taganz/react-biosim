import type { GenerationRow } from "@/simulation/headless/runHeadless";

/*
 * Stops a headless run when a metric reaches a target, or when it stops improving.
 * See "Stopping at a target" in docs/user/headless-runner.md.
 */

/** fitness: the generation's maxFitnessValue; survival: survivors ÷ starting population × 100 */
export type StopMetric = "fitness" | "survival";

export type StopCondition = {
  /** default "fitness" */
  metric?: StopMetric;
  /** stop with "reached" when the metric, averaged over the window, is at least this */
  target?: number;
  /** generations averaged, the last ones of the same run (default 1: each generation alone) */
  window?: number;
  /** stop with "stalled" when the averaged metric has not improved for this many generations */
  stall?: number;
  /** what counts as an improvement: more than the value of the last improvement + stallGain (default 0: a new best) */
  stallGain?: number;
};

export type StopOutcome = "reached" | "stalled";

export function metricValue(row: GenerationRow, metric: StopMetric): number {
  if (metric === "fitness") return row.maxFitnessValue;
  return row.startingPopulation > 0 ? row.survivorCount / row.startingPopulation * 100 : 0;
}

export class StopTracker {
  readonly metric: StopMetric;
  private readonly window: number;
  private run = -1;
  private values: number[] = [];
  /** the averaged metric of the last generation, undefined until the window is full */
  value: number | undefined;
  /** the best averaged value of the current run, and the generation it was reached in */
  best: number | undefined;
  bestGeneration: number | undefined;
  /** the value of the last improvement, which the next one has to beat by more than stallGain */
  private reference: number | undefined;
  /** generations since the last improvement */
  sinceImprovement = 0;
  /** generation the target was reached in */
  reachedGeneration: number | undefined;

  constructor(private readonly condition: StopCondition) {
    this.metric = condition.metric ?? "fitness";
    this.window = Math.max(1, Math.floor(condition.window ?? 1));
  }

  /** Adds a finished generation; returns why the run should stop, if it should */
  add(row: GenerationRow): StopOutcome | undefined {
    // after an extinction the run starts again from generation 1: so does the tracking
    if (row.run !== this.run) {
      this.run = row.run;
      this.values = [];
      this.value = this.best = this.bestGeneration = this.reference = undefined;
      this.sinceImprovement = 0;
    }
    this.values.push(metricValue(row, this.metric));
    if (this.values.length > this.window) this.values.shift();
    if (this.values.length < this.window) return undefined;

    const value = this.values.reduce((total, v) => total + v, 0) / this.window;
    this.value = value;
    if (this.best === undefined || value > this.best) {
      this.best = value;
      this.bestGeneration = row.generation;
    }
    if (this.reference === undefined || value > this.reference + (this.condition.stallGain ?? 0)) {
      this.reference = value;
      this.sinceImprovement = 0;
    } else {
      this.sinceImprovement++;
    }

    if (this.condition.target !== undefined && value >= this.condition.target) {
      this.reachedGeneration = row.generation;
      return "reached";
    }
    if (this.condition.stall !== undefined && this.sinceImprovement >= this.condition.stall) return "stalled";
    return undefined;
  }
}
