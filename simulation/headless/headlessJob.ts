import { runHeadless, GenerationRow, SimulationOverrides } from "@/simulation/headless/runHeadless";
import { generationsCsv, headlessSummary, HeadlessSummary } from "@/simulation/headless/headlessOutput";
import type { StopCondition } from "@/simulation/headless/stopCondition";
import { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import { serializeSimulationData } from "@/simulation/serialization/formatters/simulationDataSerialization";
import { createZip } from "@/simulation/log/zip";

/*
 * One run of the launcher page (/headless), as the worker runs it: the options of the command line
 * in one object, and the files of results/<name>/ as text. Kept apart from the worker so tests can run it.
 */

export type HeadlessJob = {
  name: string;
  /** "startup", or the text of a .sim file */
  base: "startup" | { name: string; text: string };
  resume?: boolean;
  generations: number;
  overrides?: SimulationOverrides;
  seed?: number;
  log?: boolean;
  maxRestarts?: number;
  maxSeconds?: number;
  stopWhen?: StopCondition;
};

export type HeadlessJobFiles = {
  summary: string;
  generations: string;
  setup: string;
  final: string;
  /** with log: the log files and final.sim in one zip, as the app saves the log */
  logZip?: Blob;
};

export type HeadlessJobResult = { summary: HeadlessSummary; files: HeadlessJobFiles; warnings: string[] };

export async function runHeadlessJob(job: HeadlessJob, onGeneration: (row: GenerationRow) => void, signal?: AbortSignal): Promise<HeadlessJobResult> {
  const base = job.base === "startup" ? "startup" : JSON.parse(job.base.text) as SavedSimulationData;
  const result = await runHeadless({
    base,
    resume: job.resume,
    generations: job.generations,
    overrides: job.overrides,
    seed: job.seed,
    log: job.log,
    maxRestarts: job.maxRestarts,
    maxSeconds: job.maxSeconds,
    stopWhen: job.stopWhen,
    signal,
    onGeneration,
  });
  const wc = result.worldController;
  const logFiles = job.log ? wc.simulationLog.recordedFiles() : [];
  const final = JSON.stringify(serializeSimulationData(wc, true));
  const summary = headlessSummary({
    name: job.name,
    base: job.base === "startup" ? "startup" : job.base.name,
    resume: job.resume, generations: job.generations, overrides: job.overrides, stopWhen: job.stopWhen,
    files: ["summary.json", "generations.csv", "setup.sim", "final.sim", ...(logFiles.length > 0 ? ["log.zip"] : [])],
  }, result);
  const logZip = logFiles.length > 0
    ? await createZip([
      ...logFiles.map((file) => ({ name: `log-${file.kind}.csv`, parts: file.lines })),
      { name: "final.sim", parts: [final] },
    ])
    : undefined;
  return {
    summary,
    files: {
      summary: JSON.stringify(summary, null, 2),
      generations: generationsCsv(result.rows),
      setup: JSON.stringify(result.setup, null, 2),
      final,
      logZip,
    },
    warnings: result.unknownKeys.map((key) => `"${key}" is not a setting of the base; it was added but probably does nothing`),
  };
}

/* messages between the page and the worker */

export type ToWorker = { type: "start"; job: HeadlessJob } | { type: "stop" };

export type FromWorker =
  | { type: "row"; row: GenerationRow }
  | { type: "done"; result: HeadlessJobResult }
  | { type: "error"; message: string };
