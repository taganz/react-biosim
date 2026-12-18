"use client";

import { ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import classNames from "classnames";
import Button from "@/components/global/Button";
import StatusMessage from "@/components/global/StatusMessage";
import MetricChart, { ChartLine } from "@/components/headless/MetricChart";
import { simulatorUrl, storePendingSimulation } from "@/components/headless/pendingSimulation";
import { DemoScenario, demoScenarioDescription, demoScenarioUrl, fetchDemoScenarios } from "@/components/simulation/tabs/files/demoScenarios";
import type { GenerationRow } from "@/simulation/headless/runHeadless";
import { overridesFromAssignments, parseSeeds } from "@/simulation/headless/headlessOutput";
import { FromWorker, HeadlessJob, HeadlessJobResult, ToWorker } from "@/simulation/headless/headlessJob";
import { metricValue, StopCondition, StopMetric } from "@/simulation/headless/stopCondition";
import { createZip } from "@/simulation/log/zip";
import { Translate, useLang, useT } from "@/components/i18n/useLang";
import { Words } from "@/components/i18n/lang";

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

const STATUS_TEXT: Record<JobStatus, Words> = {
  queued: { en: "waiting", es: "en espera", ca: "en espera" },
  running: { en: "running", es: "en marcha", ca: "en marxa" },
  stopping: { en: "stopping…", es: "parando…", ca: "aturant…" },
  error: { en: "error", es: "error", ca: "error" },
  completed: { en: "completed", es: "completada", ca: "completada" },
  reached: { en: "target reached", es: "objetivo alcanzado", ca: "objectiu assolit" },
  stalled: { en: "stalled", es: "estancada", ca: "estancada" },
  extinct: { en: "extinct", es: "extinguida", ca: "extingida" },
  timeout: { en: "time limit", es: "límite de tiempo", ca: "límit de temps" },
  stopped: { en: "stopped", es: "parada", ca: "aturada" },
};

const isActive = (job: Job) => job.status === "queued" || job.status === "running" || job.status === "stopping";

/** an optional number: empty is undefined */
function optionalNumber(label: string, text: string, t: Translate): number | undefined {
  if (text.trim() === "") return undefined;
  const value = Number(text);
  if (!Number.isFinite(value)) throw new Error(t({ en: "{label} is not a number", es: "{label} no es un número", ca: "{label} no és un número" }, { label }));
  return value;
}

function requiredNumber(label: string, text: string, min: number, t: Translate): number {
  const value = optionalNumber(label, text, t);
  if (value === undefined) throw new Error(t({ en: "{label} is missing", es: "falta {label}", ca: "falta {label}" }, { label }));
  if (value < min) throw new Error(t({ en: "{label} must be at least {min}", es: "{label} debe ser al menos {min}", ca: "{label} ha de ser com a mínim {min}" }, { label, min }));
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

// the names of the fields that errors also use
const LABELS = {
  generations: { en: "Generations", es: "Generaciones", ca: "Generacions" },
  target: { en: "Target", es: "Objetivo", ca: "Objectiu" },
  window: { en: "Window", es: "Ventana", ca: "Finestra" },
  stall: { en: "Stall", es: "Estancamiento", ca: "Estancament" },
  stallGain: { en: "Stall gain", es: "Mejora mínima", ca: "Millora mínima" },
  parallel: { en: "At once", es: "A la vez", ca: "Alhora" },
  maxSeconds: { en: "Max seconds", es: "Máx. segundos", ca: "Màx. segons" },
  maxRestarts: { en: "Max restarts", es: "Máx. reinicios", ca: "Màx. reinicis" },
} satisfies Record<string, Words>;

export default function HeadlessLauncher() {
  // rendered only in the browser (HeadlessLauncherClient), so the saved form can be read at once
  const [form, setForm] = useState<Form>(readSavedForm);
  const t = useT();
  const lang = useLang();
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
        job.error = event.message || t({ en: "the worker failed", es: "el worker ha fallado", ca: "el worker ha fallat" });
        finish();
      };
      worker.postMessage({ type: "start", job: job.job } satisfies ToWorker);
    });
    scheduleRender();
  }

  const start = async () => {
    try {
      const seeds = parseSeeds(form.seeds);
      const generations = requiredNumber(t(LABELS.generations), form.generations, 1, t);
      const stopWhen: StopCondition = {
        metric: form.metric,
        target: optionalNumber(t(LABELS.target), form.target, t),
        window: requiredNumber(t(LABELS.window), form.window, 1, t),
        stall: optionalNumber(t(LABELS.stall), form.stall, t),
        stallGain: optionalNumber(t(LABELS.stallGain), form.stallGain, t) ?? 0,
      };
      const lines = form.settings.split("\n").map((line) => line.trim()).filter((line) => line !== "" && !line.startsWith("#"));
      const overrides = overridesFromAssignments(lines);

      let base: HeadlessJob["base"] = "startup";
      if (form.base === "file") {
        if (!file) throw new Error(t({ en: "choose a .sim file", es: "elige un archivo .sim", ca: "tria un fitxer .sim" }));
        base = file;
      } else if (form.base.startsWith("demo:")) {
        const demo = demos[Number(form.base.slice(5))];
        if (!demo) throw new Error(t({ en: "choose a demo scenario", es: "elige un escenario de demostración", ca: "tria un escenari de demostració" }));
        setMessage({
          state: "loading",
          message: t({ en: "Reading \"{name}\"…", es: "Leyendo \"{name}\"…", ca: "Llegint \"{name}\"…" }, { name: demoScenarioDescription(demo, lang) }),
        });
        const response = await fetch(demoScenarioUrl(demo.file));
        if (!response.ok) {
          throw new Error(t({ en: "the scenario file was not found (HTTP {status})", es: "no se encontró el archivo del escenario (HTTP {status})", ca: "no s'ha trobat el fitxer de l'escenari (HTTP {status})" }, { status: response.status }));
        }
        base = { name: demo.file, text: await response.text() };
      }

      jobs.current.forEach((job) => job.worker?.terminate());
      parallel.current = Math.max(1, Math.floor(optionalNumber(t(LABELS.parallel), form.parallel, t) ?? Math.min(seeds.length, cores)));
      runStopWhen.current = stopWhen.target !== undefined || stopWhen.stall !== undefined ? stopWhen : undefined;
      const name = form.name.trim() || "run";
      jobs.current = seeds.map((seed) => {
        const job: HeadlessJob = {
          name: `${name}-s${seed}`, base, resume: form.base !== "startup" && form.resume, generations, overrides, seed,
          log: form.log, maxRestarts: requiredNumber(t(LABELS.maxRestarts), form.maxRestarts, 0, t),
          maxSeconds: optionalNumber(t(LABELS.maxSeconds), form.maxSeconds, t), stopWhen: runStopWhen.current,
        };
        return { seed, name: job.name, job, status: "queued", rows: [] } satisfies Job;
      });
      setMessage({ state: "idle" });
      pump();
    } catch (error) {
      setMessage({
        state: "error",
        message: t({ en: "Cannot start: {error}.", es: "No se puede empezar: {error}.", ca: "No es pot començar: {error}." }, { error: error instanceof Error ? error.message : String(error) }),
      });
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
      setMessage({
        state: "error",
        message: t({ en: "Could not hand the file to the simulator: {error}. Download final.sim and load it instead.", es: "No se pudo pasar el archivo al simulador: {error}. Descarga final.sim y cárgalo en su lugar.", ca: "No s'ha pogut passar el fitxer al simulador: {error}. Baixa final.sim i carrega'l en lloc d'això." }, { error: String(error) }),
      });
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
  const metricLabel = metric === "fitness"
    ? t({ en: "Fitness", es: "Aptitud", ca: "Aptitud" })
    : t({ en: "Survival %", es: "Supervivencia %", ca: "Supervivència %" });
  const lines: ChartLine[] = list.map((job, index) => {
    const lastRun = job.rows.length > 0 ? job.rows[job.rows.length - 1].run : 0;
    return {
      label: t({ en: "seed {seed}", es: "semilla {seed}", ca: "llavor {seed}" }, { seed: job.seed }),
      color: COLORS[index % COLORS.length],
      points: job.rows.filter((row) => row.run === lastRun).map((row) => [row.generation, metricValue(row, metric)] as [number, number]),
    };
  });

  return (
    <div className="flex flex-col gap-8">
      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
<Field label={t({ en: "Name", es: "Nombre", ca: "Nom" })} hint={t({ en: "Each seed is named <name>-s<seed>", es: "Cada semilla se llama <nombre>-s<semilla>", ca: "Cada llavor es diu <nom>-s<llavor>" })}>
          <input className={inputClass} value={form.name} onChange={(e) => update("name", e.target.value)} />
        </Field>
<Field label={t({ en: "Start from", es: "Empezar desde", ca: "Comença des de" })}>
          <select className={inputClass} value={form.base} onChange={(e) => update("base", e.target.value)}>
            <option value="startup">{t({ en: "The settings the simulator opens with", es: "Los ajustes con que se abre el simulador", ca: "Els ajustos amb què s'obre el simulador" })}</option>
            {demos.map((demo, index) => (
              <option key={demo.file} value={`demo:${index}`}>
                {t({ en: "Demo: {name}", es: "Demo: {name}", ca: "Demo: {name}" }, { name: demoScenarioDescription(demo, lang) })}
              </option>
            ))}
            <option value="file">{t({ en: "A .sim file…", es: "Un archivo .sim…", ca: "Un fitxer .sim…" })}</option>
          </select>
        </Field>
        {form.base === "file" ? (
          <Field
            label={t({ en: ".sim file", es: "Archivo .sim", ca: "Fitxer .sim" })}
            hint={file
              ? t({ en: "Read: {name}", es: "Leído: {name}", ca: "Llegit: {name}" }, { name: file.name })
              : t({ en: "Saved from the simulator (Files → Save)", es: "Guardado desde el simulador (Archivos → Guardar)", ca: "Desat des del simulador (Fitxers → Desa)" })}
          >
            <input type="file" accept=".sim,.json" className="text-sm" onChange={handleFile} />
          </Field>
        ) : <div className="hidden lg:block" />}
        {form.base !== "startup" && (
          <label className="flex items-center gap-2 text-sm md:col-span-2 lg:col-span-3">
            <input type="checkbox" checked={form.resume} onChange={(e) => update("resume", e.target.checked)} />
            {t({ en: "Continue the saved run (its creatures and generation) instead of starting from generation 1", es: "Continuar la ejecución guardada (sus criaturas y generación) en lugar de empezar desde la generación 1", ca: "Continua l'execució desada (les seves criatures i generació) en lloc de començar des de la generació 1" })}
          </label>
        )}

        <Field label={t(LABELS.generations)} hint={t({ en: "The most a run takes", es: "Lo máximo que dura una ejecución", ca: "El màxim que dura una execució" })}>
          <input className={inputClass} inputMode="numeric" value={form.generations} onChange={(e) => update("generations", e.target.value)} />
        </Field>
<Field label={t({ en: "Seeds", es: "Semillas", ca: "Llavors" })} hint={t({ en: "Such as 1-5 or 1, 4, 7: one run each", es: "Como 1-5 o 1, 4, 7: una ejecución cada una", ca: "Com 1-5 o 1, 4, 7: una execució cadascuna" })}>
          <input className={inputClass} value={form.seeds} onChange={(e) => update("seeds", e.target.value)} />
        </Field>
        <Field
          label={t(LABELS.parallel)}
          hint={t({ en: "Runs at the same time; empty: as many as the seeds, up to the {cores} cores of this computer", es: "Ejecuciones a la vez; vacío: tantas como semillas, hasta los {cores} núcleos de este ordenador", ca: "Execucions alhora; buit: tantes com llavors, fins als {cores} nuclis d'aquest ordinador" }, { cores })}
        >
          <input className={inputClass} inputMode="numeric" placeholder={String(cores)} value={form.parallel} onChange={(e) => update("parallel", e.target.value)} />
        </Field>

<Field label={t({ en: "Metric", es: "Métrica", ca: "Mètrica" })} hint={t({ en: "What the target and the stall look at", es: "Lo que miran el objetivo y el estancamiento", ca: "El que miren l'objectiu i l'estancament" })}>
          <select className={inputClass} value={form.metric} onChange={(e) => update("metric", e.target.value as StopMetric)}>
            <option value="fitness">{t({ en: "Fitness (the value of the fitness chart)", es: "Aptitud (el valor del gráfico de aptitud)", ca: "Aptitud (el valor del gràfic d'aptitud)" })}</option>
            <option value="survival">{t({ en: "Survival (% of the population, fixed species left out)", es: "Supervivencia (% de la población, sin las especies fijas)", ca: "Supervivència (% de la població, sense les espècies fixes)" })}</option>
          </select>
        </Field>
        <Field label={t(LABELS.target)} hint={t({ en: "Stop when the metric gets here; empty: no target", es: "Parar cuando la métrica llegue aquí; vacío: sin objetivo", ca: "Atura quan la mètrica arribi aquí; buit: sense objectiu" })}>
          <input className={inputClass} inputMode="decimal" value={form.target} onChange={(e) => update("target", e.target.value)} />
        </Field>
        <Field label={t(LABELS.window)} hint={t({ en: "Average the metric over this many generations", es: "Promediar la métrica sobre este número de generaciones", ca: "Fes la mitjana de la mètrica sobre aquest nombre de generacions" })}>
          <input className={inputClass} inputMode="numeric" value={form.window} onChange={(e) => update("window", e.target.value)} />
        </Field>
        <Field label={t(LABELS.stall)} hint={t({ en: "Stop after this many generations without improving; empty: never", es: "Parar tras este número de generaciones sin mejorar; vacío: nunca", ca: "Atura després d'aquest nombre de generacions sense millorar; buit: mai" })}>
          <input className={inputClass} inputMode="numeric" value={form.stall} onChange={(e) => update("stall", e.target.value)} />
        </Field>
        <Field label={t(LABELS.stallGain)} hint={t({ en: "How much the metric must rise to count as an improvement", es: "Cuánto debe subir la métrica para contar como mejora", ca: "Quant ha de pujar la mètrica per comptar com a millora" })}>
          <input className={inputClass} inputMode="decimal" value={form.stallGain} onChange={(e) => update("stallGain", e.target.value)} />
        </Field>
        <Field label={t(LABELS.maxSeconds)} hint={t({ en: "Time limit of each run; empty: none", es: "Límite de tiempo de cada ejecución; vacío: ninguno", ca: "Límit de temps de cada execució; buit: cap" })}>
          <input className={inputClass} inputMode="numeric" value={form.maxSeconds} onChange={(e) => update("maxSeconds", e.target.value)} />
        </Field>
        <Field label={t(LABELS.maxRestarts)} hint={t({ en: "Stop after the population dies out more times than this", es: "Parar cuando la población se extinga más veces que esto", ca: "Atura quan la població s'extingeixi més vegades que això" })}>
          <input className={inputClass} inputMode="numeric" value={form.maxRestarts} onChange={(e) => update("maxRestarts", e.target.value)} />
        </Field>

        <div className="md:col-span-2 lg:col-span-3">
          <Field
            label={t({ en: "Settings to change", es: "Ajustes para cambiar", ca: "Ajustos per canviar" })}
            hint={t({ en: "One per line, as --set: worldGenerationsData.initialPopulation=500. Lines starting with # are ignored.", es: "Uno por línea, como --set: worldGenerationsData.initialPopulation=500. Las líneas que empiezan por # se ignoran.", ca: "Un per línia, com --set: worldGenerationsData.initialPopulation=500. Les línies que comencen per # s'ignoren." })}
          >
            <textarea className={classNames(inputClass, "min-h-24 font-mono text-xs")} value={form.settings}
              onChange={(e) => update("settings", e.target.value)} placeholder={"worldControllerData.size=64\nworldGenerationsData.mutationProbability=0.01"} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.log} onChange={(e) => update("log", e.target.checked)} />
          {t({ en: "Record the log (log.zip, for the log analysis page)", es: "Grabar el registro (log.zip, para la página de análisis del registro)", ca: "Enregistra el registre (log.zip, per a la pàgina d'anàlisi del registre)" })}
        </label>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={start} disabled={anyActive}>{t({ en: "Start", es: "Empezar", ca: "Comença" })}</Button>
        <Button onClick={stopAll} disabled={!anyActive}>{t({ en: "Stop all", es: "Parar todas", ca: "Atura-les totes" })}</Button>
        <Button onClick={downloadAll} disabled={!anyDone}>{t({ en: "Download all (zip)", es: "Descargar todo (zip)", ca: "Baixa-ho tot (zip)" })}</Button>
      </div>
      <StatusMessage status={message} />

      {list.length > 0 && (
        <section className="flex flex-col gap-4">
          <MetricChart lines={lines} target={view.stopWhen?.target} yLabel={metricLabel} />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-grey-mid">
                  <th className="p-2">{t({ en: "Seed", es: "Semilla", ca: "Llavor" })}</th>
                  <th className="p-2">{t({ en: "Status", es: "Estado", ca: "Estat" })}</th>
                  <th className="p-2">{t({ en: "Generation", es: "Generación", ca: "Generació" })}</th>
                  <th className="p-2">{metricLabel}</th>
                  <th className="p-2">{t({ en: "Best", es: "Mejor", ca: "Millor" })}</th>
                  <th className="p-2">{t({ en: "Restarts", es: "Reinicios", ca: "Reinicis" })}</th>
                  <th className="p-2">{t({ en: "Seconds", es: "Segundos", ca: "Segons" })}</th>
                  <th className="p-2">{t({ en: "Files", es: "Archivos", ca: "Fitxers" })}</th>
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
                        {t(STATUS_TEXT[job.status])}
                        {stop?.reachedGeneration != null && t({ en: " at generation {gen}", es: " en la generación {gen}", ca: " a la generació {gen}" }, { gen: stop.reachedGeneration })}
                        {job.error && <div className="text-xs text-red">{job.error}</div>}
                        {job.result?.warnings.map((warning) => <div key={warning} className="text-xs">{warning}</div>)}
                      </td>
                      <td className="p-2">{last ? last.generation : "–"}{last && last.run > 0 ? t({ en: " (run {run})", es: " (ejecución {run})", ca: " (execució {run})" }, { run: last.run }) : ""}</td>
                      <td className="p-2">{last ? Math.round(metricValue(last, metric) * 100) / 100 : "–"}</td>
                      <td className="p-2">{best !== undefined && best !== null ? Math.round(best * 100) / 100 : "–"}</td>
                      <td className="p-2">{job.result?.summary.restarts ?? (last?.run ?? 0)}</td>
                      <td className="p-2">{job.result ? job.result.summary.seconds : ""}</td>
                      <td className="p-2">
                        <div className="flex flex-wrap gap-1">
                          {isActive(job) && <Button onClick={() => stopJob(job.seed)} disabled={job.status === "stopping"}>{t({ en: "Stop", es: "Parar", ca: "Atura" })}</Button>}
                          {files && (
                            <>
                              <Button variant="primary" onClick={() => openInSimulator(job)}>{t({ en: "Open in simulator", es: "Abrir en el simulador", ca: "Obre al simulador" })}</Button>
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
