"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import type WorldController from "@/simulation/world/WorldController";
import type { SimulationOverrides } from "@/simulation/headless/runHeadless";
import GenerationsWorld, { GenerationPoint, GenerationsSpeed, GenerationsState } from "@/simulation/aula/GenerationsWorld";
import GenerationChart, { GenerationSeries } from "./GenerationChart";
import { AulaNav, BUTTON_PRIMARY, BUTTON_SECONDARY, Note, Panel, Segmented } from "./AulaUi";

/*
A classroom page about evolution: the same layout and controls as /aula, for an experiment that
runs by generations (GenerationsWorld). Each page (/aula/seleccion, /aula/laberinto) is a config:
its texts, its options, how its scenario is built from them, what it measures each generation, the
messages it shows and its activities. All text is in Spanish.

The previous run stays on the chart in grey, with the options it had, so that the student can
compare two options. Nothing the student writes is saved.
*/

export type Score = Record<string, number>;

export type Choice<O> = {
  key: keyof O & string;
  title: string;
  help?: string;
  options: { value: string; label: string }[];
};

export type Message = { kind: "info" | "good" | "bad" | "warning"; text: ReactNode };

export type EvolutionConfig<O extends Record<string, string>, S extends Score> = {
  /** the route, for the links between the experiments */
  path: string;
  title: string;
  intro: ReactNode;
  choices: Choice<O>[];
  defaultOptions: O;
  overrides: (options: O) => SimulationOverrides;
  measure: (controller: WorldController) => S;
  maxGenerations: number;
  /** the lines of the chart, as % */
  series: GenerationSeries<keyof S & string>[];
  chartLabel: string;
  /** the boxes under the world */
  counters: (last: GenerationPoint<S> | undefined, state: GenerationsState<S>) => { label: string; value: string }[];
  /** milestones of the run, and how it ended */
  messages: (state: GenerationsState<S>, options: O) => Message[];
  /** what the colours of the world mean */
  legend: ReactNode;
  activities: ReactNode;
  /** for teachers: how the model works and its settings */
  teacher: ReactNode;
};

const SPEEDS: { value: GenerationsSpeed; label: string }[] = [
  { value: "slow", label: "Lenta" },
  { value: "normal", label: "Normal" },
  { value: "fast", label: "Rápida" },
];

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

const sameOptions = <O extends Record<string, string>>(a: O, b: O) => Object.keys(a).every((key) => a[key] === b[key]);

export default function EvolutionApp<O extends Record<string, string>, S extends Score>({ config }: { config: EvolutionConfig<O, S> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<GenerationsWorld<S> | null>(null);
  const [state, setState] = useState<GenerationsState<S> | null>(null);
  const [options, setOptions] = useState<O>(config.defaultOptions);
  // the options of the run on screen; null before the first start
  const [runOptions, setRunOptions] = useState<O | null>(null);
  // the run before it, in grey on the chart
  const [previous, setPrevious] = useState<{ history: readonly GenerationPoint<S>[]; options: O } | null>(null);
  const [speed, setSpeed] = useState<GenerationsSpeed>("normal");
  const [startError, setStartError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const world = new GenerationsWorld<S>(canvas, { measure: config.measure, maxGenerations: config.maxGenerations });
    worldRef.current = world;
    const unsubscribe = world.subscribe(setState);
    // the world fills its square; repaint it when the square changes size
    const observer = new ResizeObserver(() => world.redraw());
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      unsubscribe();
      world.destroy();
      worldRef.current = null;
    };
  }, [config]);

  const start = () => {
    const world = worldRef.current;
    if (!world) return;
    const current = world.getState();
    world.setSpeed(speed);
    try {
      world.start(config.overrides(options));
    } catch (error) {
      setStartError(reason(error));
      return;
    }
    if (runOptions && current.history.length > 0) setPrevious({ history: current.history, options: runOptions });
    setStartError(null);
    setRunOptions(options);
  };

  const togglePause = () => {
    const world = worldRef.current;
    if (!world || !state) return;
    if (state.running) world.pause(); else world.resume();
  };

  const changeSpeed = (value: GenerationsSpeed) => {
    setSpeed(value);
    worldRef.current?.setSpeed(value);
  };

  const started = runOptions !== null && state !== null && state.generation > 0;
  const ended = state !== null && (state.extinct || state.finished);
  const pendingChanges = runOptions !== null && !sameOptions(options, runOptions);
  const last = state?.history[state.history.length - 1];
  const describe = (o: O) => config.choices
    .map((choice) => choice.options.find((option) => option.value === o[choice.key])?.label.toLowerCase())
    .join(", ");

  return (
    <main lang="es" className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <header className="border-b border-[#ddd] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <AulaNav current={config.path} />
          <h1 className="text-2xl font-bold">{config.title}</h1>
          <div className="mt-1 space-y-1 text-[#444]">{config.intro}</div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label="El mundo">
          {/* in one column the world leaves room for the controls below it */}
          <div className="relative mx-auto max-w-[55vh] lg:max-w-none">
            <canvas
              ref={canvasRef}
              className="aspect-square w-full rounded-lg border border-[#bbb] bg-world"
              aria-label="Mapa del mundo con las criaturas"
            />
            {!started && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#c8c8c8]">
                <p className="max-w-xs px-4 text-center text-lg">
                  Elige las opciones y pulsa <b>Empezar</b>.
                </p>
              </div>
            )}
          </div>
          <div className="mt-2 text-sm text-[#444]">{config.legend}</div>

          <ul className="mt-3 grid grid-cols-3 gap-2 text-center" aria-label="Cómo va la prueba">
            {state && config.counters(last, state).map(({ label, value }) => (
              <li key={label} className="rounded-lg border border-[#ddd] bg-white px-2 py-2">
                <span className="block text-sm">{label}</span>
                <span className="block text-2xl font-bold tabular-nums">{started ? value : "–"}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Controles y gráficas">
          <Panel title="1. Prepara el experimento">
            {config.choices.map((choice) => (
              <Segmented
                key={choice.key}
                name={choice.key}
                title={choice.title}
                help={choice.help}
                value={options[choice.key]}
                options={choice.options}
                onChange={(value) => setOptions({ ...options, [choice.key]: value })}
              />
            ))}
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={start} className={BUTTON_PRIMARY}>
                {runOptions ? "↺ Empezar de nuevo" : "▶ Empezar"}
              </button>
              {started && (
                <button type="button" onClick={togglePause} disabled={ended} className={BUTTON_SECONDARY}>
                  {state.running ? "⏸ Pausa" : "▶ Seguir"}
                </button>
              )}
            </div>
            <div className="mt-2 space-y-2">
              {pendingChanges && (
                <Note kind="warning">Has cambiado las opciones. Pulsa <b>Empezar de nuevo</b> para probarlas.</Note>
              )}
              {startError && (
                <p className="rounded bg-[#fde8e8] px-3 py-2 text-sm" role="alert">
                  No se ha podido empezar. Prueba otra vez, o avisa a tu profesor o profesora.
                  <span className="mt-1 block text-xs text-[#666]">{startError}</span>
                </p>
              )}
            </div>
          </Panel>

          <Panel
            title="2. Observa"
            aside={
              <p className="tabular-nums">
                Generación <b>{started ? state.generation : 0}</b> de {config.maxGenerations}
              </p>
            }
          >
            <div className="mb-3 max-w-xs">
              <Segmented name="speed" title="Velocidad" value={speed} options={SPEEDS} onChange={changeSpeed} />
            </div>
            {started && !ended && (
              <div className="mb-3 h-2 overflow-hidden rounded bg-[#e5e5e5]" aria-hidden>
                <div className="h-full bg-[#9a9a9a]" style={{ width: `${(state.step / state.stepsPerGen) * 100}%` }} />
              </div>
            )}
            <GenerationChart
              history={state?.history ?? []}
              previous={previous?.history ?? null}
              series={config.series}
              maxGenerations={config.maxGenerations}
              label={config.chartLabel}
            />
            {previous && (
              <p className="mt-1 flex items-center gap-2 text-sm text-[#555]">
                <svg width="28" height="8" aria-hidden><line x1="0" y1="4" x2="28" y2="4" stroke="#a8a8a8" strokeWidth="2" strokeDasharray="5 3" /></svg>
                Prueba anterior: {describe(previous.options)}
              </p>
            )}
            <div role="status" className="mt-2 space-y-1">
              {state && runOptions && config.messages(state, runOptions).map((message, index) => (
                <Note key={index} kind={message.kind}>{message.text}</Note>
              ))}
            </div>
          </Panel>
        </section>
      </div>

      <section className="mx-auto max-w-6xl px-4 pb-10" aria-labelledby="actividades">
        <h2 id="actividades" className="mb-3 text-xl font-bold">Actividades</h2>
        <p className="mb-4 text-[#444]">
          Antes de cada prueba, escribe qué crees que pasará. Después compruébalo y anota lo que has
          visto. Lo que escribes aquí no se guarda: cópialo en tu cuaderno antes de cerrar la página.
        </p>
        <ol className="grid gap-4 md:grid-cols-2">{config.activities}</ol>
        <p className="mt-6 text-sm text-[#666]">
          Cada vez que empiezas, las criaturas son distintas: sus genes se eligen al azar. Si un
          resultado te sorprende, repite la prueba.
        </p>

        <details className="mt-8 rounded-lg border border-[#ddd] bg-white p-4 text-sm">
          <summary className="cursor-pointer font-bold">Para el profesorado: el modelo</summary>
          <div className="mt-3 space-y-3">{config.teacher}</div>
        </details>
      </section>
    </main>
  );
}
