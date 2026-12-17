"use client";

import { ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import classNames from "classnames";
import Button from "@/components/global/Button";
import StatusMessage from "@/components/global/StatusMessage";
import MetricChart, { ChartLine } from "@/components/headless/MetricChart";
import { simulatorUrl, storePendingSimulation } from "@/components/headless/pendingSimulation";
import { DemoScenario, demoScenarioUrl, fetchDemoScenarios } from "@/components/simulation/tabs/files/demoScenarios";
import type { GenerationRow } from "@/simulation/headless/runHeadless";
import { overridesFromAssignments, parseSeeds } from "@/simulation/headless/headlessOutput";
import { FromWorker, HeadlessJob, HeadlessJobResult, ToWorker } from "@/simulation/headless/headlessJob";
import { metricValue, StopCondition, StopMetric } from "@/simulation/headless/stopCondition";
import { createZip } from "@/simulation/log/zip";

/*
 * Launcher page (/headless): the options of the headless runner (npm run sim) in a form, one Web
 * Worker per seed, as many at once as the computer has cores. See docs/user/headless-launcher.md.
 */

type Form = {
  name: string;
  /** "startup", "demo:<index>" or "file" */
  base: string;
  resume: boolean;
  generations: string;
  seeds: string;
  parallel: string;
  maxSeconds: string;
  maxRestarts: string;
  metric: StopMetric;
  target: string;
  window: string;
  stall: string;
  stallGain: string;
  settings: string;
  log: boolean;
};

const DEFAULT_FORM: Form = {
  name: "run", base: "startup", resume: false, generations: "100", seeds: "1-4", parallel: "",
  maxSeconds: "", maxRestarts: "5", metric: "fitness", target: "", window: "1", stall: "", stallGain: "0",
  settings: "", log: false,
};

const FORM_STORAGE_KEY = "headless-launcher-form";

type JobStatus = "queued" | "running" | "stopping" | "error" | HeadlessJobResult["summary"]["status"];

type Job = {
  seed: number;
  name: string;
  job: HeadlessJob;
  status: JobStatus;
  rows: GenerationRow[];
  result?: HeadlessJobResult;
  error?: string;
  worker?: Worker;
};

const COLORS = ["#4e9af1", "#f28e2b", "#59c27a", "#e15759", "#b07aa1", "#edc948", "#76b7b2", "#ff9da7"];

const STATUS_TEXT: Record<JobStatus, string> = {
  queued: "waiting", running: "running", stopping: "stopping…", error: "error",
  completed: "completed", reached: "target reached", stalled: "stalled", extinct: "extinct",
  timeout: "time limit", stopped: "stopped",
};

const isActive = (job: Job) => job.status === "queued" || job.status === "running" || job.status === "stopping";

/** an optional number: empty is undefined */
function optionalNumber(label: string, text: string): number | undefined {
  if (text.trim() === "") return undefined;
  const value = Number(text);
  if (!Number.isFinite(value)) throw new Error(`${label} is not a number`);
  return value;
}

function requiredNumber(label: string, text: string, min: number): number {
  const value = optionalNumber(label, text);
  if (value === undefined) throw new Error(`${label} is missing`);
  if (value < min) throw new Error(`${label} must be at least ${min}`);
  return value;
}

function download(name: string, data: BlobPart, type = "application/json") {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function readSavedForm(): Form {
  try {
    const saved = localStorage.getItem(FORM_STORAGE_KEY);
    if (!saved) return DEFAULT_FORM;
    const stored = { ...DEFAULT_FORM, ...JSON.parse(saved) } as Form;
    // the file is not kept: start from the startup settings instead
    if (stored.base === "file") stored.base = "startup";
    return stored;
  } catch {
    return DEFAULT_FORM;
  }
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span>{label}</span>
      {children}
      {hint && <span className="text-xs text-grey-light">{hint}</span>}
    </label>
  );
}

const inputClass = "rounded-sm bg-grey-mid p-2 text-white";

export default function HeadlessLauncher() {
  // rendered only in the browser (HeadlessLauncherClient), so the saved form can be read at once
  const [form, setForm] = useState<Form>(readSavedForm);
  const [demos, setDemos] = useState<DemoScenario[]>([]);
  const [file, setFile] = useState<{ name: string; text: string }>();
  const [message, setMessage] = useState<{ state: "idle" } | { state: "error" | "success" | "loading"; message: string }>({ state: "idle" });
  const [cores] = useState(() => navigator.hardwareConcurrency || 4);
  // what the page shows: a copy of the jobs, taken a few times a second
  const [view, setView] = useState<{ jobs: Job[]; stopWhen?: StopCondition }>({ jobs: [] });
  const jobs = useRef<Job[]>([]);
  const parallel = useRef(1);
  const runStopWhen = useRef<StopCondition | undefined>(undefined);
  const renderTimer = useRef<number | undefined>(undefined);

  // redraws a few times a second, not on every generation of every seed
  const scheduleRender = useCallback(() => {
    if (renderTimer.current !== undefined) return;
    renderTimer.current = window.setTimeout(() => {
      renderTimer.current = undefined;
      setView({ jobs: jobs.current.map((job) => ({ ...job, rows: job.rows.slice() })), stopWhen: runStopWhen.current });
    }, 250);
  }, []);

  useEffect(() => {
    fetchDemoScenarios().then(setDemos).catch(() => setDemos([]));
    const current = jobs;
    return () => current.current.forEach((job) => job.worker?.terminate());
  }, []);

  const update = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((old) => {
      const next = { ...old, [key]: value };
      localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  function pump() {
    const running = jobs.current.filter((job) => job.status === "running" || job.status === "stopping").length;
    const free = parallel.current - running;
    jobs.current.filter((job) => job.status === "queued").slice(0, Math.max(0, free)).forEach((job) => {
      const worker = new Worker(new URL("../../simulation/headless/headless.worker.ts", import.meta.url), { type: "module" });
      job.worker = worker;
      job.status = "running";
      const finish = () => {
        worker.terminate();
        job.worker = undefined;
        pump();
        scheduleRender();
      };
      worker.onmessage = (event: MessageEvent<FromWorker>) => {
        const data = event.data;
        if (data.type === "row") {
          job.rows.push(data.row);
          scheduleRender();
        } else if (data.type === "done") {
          job.result = data.result;
          job.status = data.result.summary.status;
          finish();
        } else {
          job.status = "error";
          job.error = data.message;
          finish();
        }
      };
      worker.onerror = (event) => {
        job.status = "error";
        job.error = event.message || "the worker failed";
        finish();
      };
      worker.postMessage({ type: "start", job: job.job } satisfies ToWorker);
    });
    scheduleRender();
  }

  const start = async () => {
    try {
      const seeds = parseSeeds(form.seeds);
      const generations = requiredNumber("Generations", form.generations, 1);
      const stopWhen: StopCondition = {
        metric: form.metric,
        target: optionalNumber("Target", form.target),
        window: requiredNumber("Window", form.window, 1),
        stall: optionalNumber("Stall", form.stall),
        stallGain: optionalNumber("Stall gain", form.stallGain) ?? 0,
      };
      const lines = form.settings.split("\n").map((line) => line.trim()).filter((line) => line !== "" && !line.startsWith("#"));
      const overrides = overridesFromAssignments(lines);

      let base: HeadlessJob["base"] = "startup";
      if (form.base === "file") {
        if (!file) throw new Error("choose a .sim file");
        base = file;
      } else if (form.base.startsWith("demo:")) {
        const demo = demos[Number(form.base.slice(5))];
        if (!demo) throw new Error("choose a demo scenario");
        setMessage({ state: "loading", message: `Reading "${demo.description}"…` });
        const response = await fetch(demoScenarioUrl(demo.file));
        if (!response.ok) throw new Error(`the scenario file was not found (HTTP ${response.status})`);
        base = { name: demo.file, text: await response.text() };
      }

      jobs.current.forEach((job) => job.worker?.terminate());
      parallel.current = Math.max(1, Math.floor(optionalNumber("At once", form.parallel) ?? Math.min(seeds.length, cores)));
      runStopWhen.current = stopWhen.target !== undefined || stopWhen.stall !== undefined ? stopWhen : undefined;
      const name = form.name.trim() || "run";
      jobs.current = seeds.map((seed) => {
        const job: HeadlessJob = {
          name: `${name}-s${seed}`, base, resume: form.base !== "startup" && form.resume, generations, overrides, seed,
          log: form.log, maxRestarts: requiredNumber("Max restarts", form.maxRestarts, 0),
          maxSeconds: optionalNumber("Max seconds", form.maxSeconds), stopWhen: runStopWhen.current,
        };
        return { seed, name: job.name, job, status: "queued", rows: [] } satisfies Job;
      });
      setMessage({ state: "idle" });
      pump();
    } catch (error) {
      setMessage({ state: "error", message: `Cannot start: ${error instanceof Error ? error.message : String(error)}.` });
    }
  };

  const stopJob = (seed: number) => {
    const job = jobs.current.find((candidate) => candidate.seed === seed);
    if (!job) return;
    if (job.status === "queued") {
      job.status = "stopped";
    } else if (job.status === "running" && job.worker) {
      job.status = "stopping";
      job.worker.postMessage({ type: "stop" } satisfies ToWorker);
    }
    scheduleRender();
  };

  const stopAll = () => jobs.current.forEach((job) => stopJob(job.seed));

  const openInSimulator = async (job: Job) => {
    if (!job.result) return;
    try {
      await storePendingSimulation({ name: `${job.name} final.sim`, text: job.result.files.final });
      window.open(simulatorUrl(), "_blank");
    } catch (error) {
      setMessage({ state: "error", message: `Could not hand the file to the simulator: ${String(error)}. Download final.sim and load it instead.` });
    }
  };

  const downloadAll = async () => {
    const done = jobs.current.filter((job) => job.result);
    const zip = await createZip(done.flatMap((job) => {
      const files = job.result!.files;
      return [
        { name: `${job.name}/summary.json`, parts: [files.summary] },
        { name: `${job.name}/generations.csv`, parts: [files.generations] },
        { name: `${job.name}/setup.sim`, parts: [files.setup] },
        { name: `${job.name}/final.sim`, parts: [files.final] },
        ...(files.logZip ? [{ name: `${job.name}/log.zip`, parts: [files.logZip] }] : []),
      ];
    }));
    download(`${form.name.trim() || "run"}-results.zip`, zip, "application/zip");
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    if (!chosen) return;
    setFile({ name: chosen.name, text: await chosen.text() });
  };

  const list = view.jobs;
  const anyActive = list.some(isActive);
  const anyDone = list.some((job) => job.result);
  const metric = view.stopWhen?.metric ?? form.metric;
  const lines: ChartLine[] = list.map((job, index) => {
    const lastRun = job.rows.length > 0 ? job.rows[job.rows.length - 1].run : 0;
    return {
      label: `seed ${job.seed}`,
      color: COLORS[index % COLORS.length],
      points: job.rows.filter((row) => row.run === lastRun).map((row) => [row.generation, metricValue(row, metric)] as [number, number]),
    };
  });

  return (
    <div className="flex flex-col gap-8">
      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Field label="Name" hint="Each seed is named <name>-s<seed>">
          <input className={inputClass} value={form.name} onChange={(e) => update("name", e.target.value)} />
        </Field>
        <Field label="Start from">
          <select className={inputClass} value={form.base} onChange={(e) => update("base", e.target.value)}>
            <option value="startup">The settings the simulator opens with</option>
            {demos.map((demo, index) => <option key={demo.file} value={`demo:${index}`}>Demo: {demo.description}</option>)}
            <option value="file">A .sim file…</option>
          </select>
        </Field>
        {form.base === "file" ? (
          <Field label=".sim file" hint={file ? `Read: ${file.name}` : "Saved from the simulator (Files → Save)"}>
            <input type="file" accept=".sim,.json" className="text-sm" onChange={handleFile} />
          </Field>
        ) : <div className="hidden lg:block" />}
        {form.base !== "startup" && (
          <label className="flex items-center gap-2 text-sm md:col-span-2 lg:col-span-3">
            <input type="checkbox" checked={form.resume} onChange={(e) => update("resume", e.target.checked)} />
            Continue the saved run (its creatures and generation) instead of starting from generation 1
          </label>
        )}

        <Field label="Generations" hint="The most a run takes">
          <input className={inputClass} inputMode="numeric" value={form.generations} onChange={(e) => update("generations", e.target.value)} />
        </Field>
        <Field label="Seeds" hint="Such as 1-5 or 1, 4, 7: one run each">
          <input className={inputClass} value={form.seeds} onChange={(e) => update("seeds", e.target.value)} />
        </Field>
        <Field label="At once" hint={`Runs at the same time; empty: as many as the seeds, up to the ${cores} cores of this computer`}>
          <input className={inputClass} inputMode="numeric" placeholder={String(cores)} value={form.parallel} onChange={(e) => update("parallel", e.target.value)} />
        </Field>

        <Field label="Metric" hint="What the target and the stall look at">
          <select className={inputClass} value={form.metric} onChange={(e) => update("metric", e.target.value as StopMetric)}>
            <option value="fitness">Fitness (the value of the fitness chart)</option>
            <option value="survival">Survival (% of the population, fixed species left out)</option>
          </select>
        </Field>
        <Field label="Target" hint="Stop when the metric gets here; empty: no target">
          <input className={inputClass} inputMode="decimal" value={form.target} onChange={(e) => update("target", e.target.value)} />
        </Field>
        <Field label="Window" hint="Average the metric over this many generations">
          <input className={inputClass} inputMode="numeric" value={form.window} onChange={(e) => update("window", e.target.value)} />
        </Field>
        <Field label="Stall" hint="Stop after this many generations without improving; empty: never">
          <input className={inputClass} inputMode="numeric" value={form.stall} onChange={(e) => update("stall", e.target.value)} />
        </Field>
        <Field label="Stall gain" hint="How much the metric must rise to count as an improvement">
          <input className={inputClass} inputMode="decimal" value={form.stallGain} onChange={(e) => update("stallGain", e.target.value)} />
        </Field>
        <Field label="Max seconds" hint="Time limit of each run; empty: none">
          <input className={inputClass} inputMode="numeric" value={form.maxSeconds} onChange={(e) => update("maxSeconds", e.target.value)} />
        </Field>
        <Field label="Max restarts" hint="Stop after the population dies out more times than this">
          <input className={inputClass} inputMode="numeric" value={form.maxRestarts} onChange={(e) => update("maxRestarts", e.target.value)} />
        </Field>

        <div className="md:col-span-2 lg:col-span-3">
          <Field label="Settings to change" hint="One per line, as --set: worldGenerationsData.initialPopulation=500. Lines starting with # are ignored.">
            <textarea className={classNames(inputClass, "min-h-24 font-mono text-xs")} value={form.settings}
              onChange={(e) => update("settings", e.target.value)} placeholder={"worldControllerData.size=64\nworldGenerationsData.mutationProbability=0.01"} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.log} onChange={(e) => update("log", e.target.checked)} />
          Record the log (log.zip, for the log analysis page)
        </label>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={start} disabled={anyActive}>Start</Button>
        <Button onClick={stopAll} disabled={!anyActive}>Stop all</Button>
        <Button onClick={downloadAll} disabled={!anyDone}>Download all (zip)</Button>
      </div>
      <StatusMessage status={message} />

      {list.length > 0 && (
        <section className="flex flex-col gap-4">
          <MetricChart lines={lines} target={view.stopWhen?.target} yLabel={metric === "fitness" ? "Fitness" : "Survival %"} />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-grey-mid">
                  <th className="p-2">Seed</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Generation</th>
                  <th className="p-2">{metric === "fitness" ? "Fitness" : "Survival %"}</th>
                  <th className="p-2">Best</th>
                  <th className="p-2">Restarts</th>
                  <th className="p-2">Seconds</th>
                  <th className="p-2">Files</th>
                </tr>
              </thead>
              <tbody>
                {list.map((job, index) => {
                  const last = job.rows[job.rows.length - 1];
                  const stop = job.result?.summary.stop;
                  const files = job.result?.files;
                  const best = stop?.best ?? (job.rows.length > 0 ? Math.max(...job.rows.filter((row) => row.run === last.run).map((row) => metricValue(row, metric))) : undefined);
                  return (
                    <tr key={job.seed} className="border-b border-grey-mid align-top">
                      <td className="p-2">
                        <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: COLORS[index % COLORS.length] }} />
                        {job.seed}
                      </td>
                      <td className="p-2">
                        {STATUS_TEXT[job.status]}
                        {stop?.reachedGeneration != null && ` at generation ${stop.reachedGeneration}`}
                        {job.error && <div className="text-xs text-red">{job.error}</div>}
                        {job.result?.warnings.map((warning) => <div key={warning} className="text-xs">{warning}</div>)}
                      </td>
                      <td className="p-2">{last ? last.generation : "–"}{last && last.run > 0 ? ` (run ${last.run})` : ""}</td>
                      <td className="p-2">{last ? Math.round(metricValue(last, metric) * 100) / 100 : "–"}</td>
                      <td className="p-2">{best !== undefined && best !== null ? Math.round(best * 100) / 100 : "–"}</td>
                      <td className="p-2">{job.result?.summary.restarts ?? (last?.run ?? 0)}</td>
                      <td className="p-2">{job.result ? job.result.summary.seconds : ""}</td>
                      <td className="p-2">
                        <div className="flex flex-wrap gap-1">
                          {isActive(job) && <Button onClick={() => stopJob(job.seed)} disabled={job.status === "stopping"}>Stop</Button>}
                          {files && (
                            <>
                              <Button variant="primary" onClick={() => openInSimulator(job)}>Open in simulator</Button>
                              <Button onClick={() => download(`${job.name} final.sim`, files.final)}>final.sim</Button>
                              <Button onClick={() => download(`${job.name} setup.sim`, files.setup)}>setup.sim</Button>
                              <Button onClick={() => download(`${job.name} generations.csv`, files.generations, "text/csv")}>generations.csv</Button>
                              <Button onClick={() => download(`${job.name} summary.json`, files.summary)}>summary.json</Button>
                              {files.logZip && <Button onClick={() => download(`${job.name} log.zip`, files.logZip!, "application/zip")}>log.zip</Button>}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
