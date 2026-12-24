"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import type WorldController from "@/simulation/world/WorldController";
import type Creature from "@/simulation/creature/Creature";
import type { SimulationOverrides } from "@/simulation/headless/runHeadless";
import GenerationsWorld, { GenerationPoint, GenerationsSpeed, GenerationsState } from "@/simulation/aula/GenerationsWorld";
import type { BestCreature, BestRule } from "@/simulation/aula/bestCreature";
import GenerationChart, { GenerationSeries } from "./GenerationChart";
import { BestTrail, CopiesReplay } from "./BestCreatureView";
import { AulaNav, BUTTON_PRIMARY, BUTTON_SECONDARY, Note, Panel, Segmented } from "./AulaUi";
import { AulaLang, AulaLangProvider } from "./aulaLang";

/*
A classroom page about evolution: the same layout and controls as /aula/ecosistema, for an experiment that
runs by generations (GenerationsWorld). Each page (/aula/seleccion, /aula/laberinto) is a config:
its texts, its options, how its scenario is built from them, what it measures each generation, the
messages it shows and its activities. Each page has a config per language (/aula/... in Spanish,
/en/aula/... in English, /ca/aula/... in Catalan); the texts of this layout are in TEXT.

The previous run stays on the chart in grey, with the options it had, so that the student can
compare two options. Nothing the student writes is saved. A page may offer a button that changes
the map once during a run (mapChange, the climate change of /aula/seleccion); the chart marks the
generation of the change.

The world is never hidden: before each run it shows the first generation, paused (a preview), and
follows the options while the student chooses them. Empezar runs that same world.
*/

export type Score = Record<string, number>;

export type Choice<O> = {
  key: keyof O & string;
  title: string;
  help?: string;
  options: { value: string; label: string }[];
};

export type Message = { kind: "info" | "good" | "bad" | "warning"; text: ReactNode };

/** "Ver a la mejor": how a page finds its best creature, what it says about it and about its copies */
export type BestConfig<S, I> = {
  rule: BestRule<I>;
  /** how many copies run in the replay */
  copies: number;
  describe: (best: BestCreature<I>) => ReactNode;
  /** what the copies did, from the score of their generation */
  replayResult: (score: S, copies: number) => ReactNode;
};

export type EvolutionConfig<O extends Record<string, string>, S extends Score, I = unknown> = {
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
  /** all the lines in one chart, with this title, instead of one chart per line */
  together?: string;
  /** the colour of each creature on the world, in place of the colour of its genes */
  colorOf?: (creature: Creature) => string;
  /** false hides the numbers of the spawn zones on the world */
  showZoneNumbers?: boolean;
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
  /** a button that shows the best creature when the run is paused or over */
  best?: BestConfig<S, I>;
  /** a button that changes the map once during a run, without starting again: a climate change */
  mapChange?: MapChangeConfig<O>;
};

export type MapChangeConfig<O> = {
  /** the text of the button */
  label: string;
  /** what it does, next to the button */
  help: ReactNode;
  /** the scenario after the change */
  overrides: (options: O) => SimulationOverrides;
  /** the label of the line that marks the change on the chart */
  marker: string;
};

/** the texts of the layout, in each language; those of each experiment are in its config */
const TEXT = {
  es: {
    speeds: [{ value: "slow", label: "Lenta" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Rápida" }] as { value: GenerationsSpeed; label: string }[],
    world: "El mundo",
    worldMap: "Mapa del mundo con las criaturas",
    previewNote: <><b>Vista previa:</b> así empieza. Pulsa <b>▶ Empezar</b>.</>,
    howItGoes: "Cómo va la prueba",
    bestBox: "La mejor criatura",
    bestOf: (generation: number) => `La mejor de la generación ${generation}`,
    close: "Cerrar",
    trail: "En el mapa, la línea blanca es su camino: sale del punto blanco y acaba en el círculo.",
    copiesTitle: (copies: number) => `¿Lo hace siempre igual? ${copies} copias de sus genes`,
    copiesHelp: "Las copias tienen exactamente sus genes, sin mutaciones, y empiezan donde empiezan todas. Si casi todas hacen lo mismo, su manera de moverse está en los genes; si no, tuvo suerte.",
    controls: "Controles y gráficas",
    prepareTitle: "1. Prepara el experimento",
    start: "▶ Empezar",
    again: "↺ Preparar otra prueba",
    pause: "⏸ Pausa",
    resume: "▶ Seguir",
    showBest: "👀 Ver a la mejor",
    noBest: "Todavía no hay ninguna criatura que comparar: deja correr la prueba unos pasos.",
    pending: <>Has cambiado las opciones. Pulsa <b>Preparar otra prueba</b> para probarlas.</>,
    startError: "No se ha podido empezar. Prueba otra vez, o avisa a tu profesor o profesora.",
    observe: "2. Observa",
    generationOf: (generation: number, max: number) => <>Generación <b>{generation}</b> de {max}</>,
    speed: "Velocidad",
    generation: "Generación",
    previous: "Prueba anterior",
    activities: "Actividades",
    activitiesIntro: "Antes de cada prueba, escribe qué crees que pasará. Después compruébalo y anota lo que has visto. Lo que escribes aquí no se guarda: cópialo en tu cuaderno antes de cerrar la página.",
    chance: "Cada vez que empiezas, las criaturas son distintas: sus genes se eligen al azar. Si un resultado te sorprende, repite la prueba.",
    teacher: "Para el profesorado: el modelo",
  },
  en: {
    speeds: [{ value: "slow", label: "Slow" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Fast" }] as { value: GenerationsSpeed; label: string }[],
    world: "The world",
    worldMap: "Map of the world with the creatures",
    previewNote: <><b>Preview:</b> this is how it starts. Press <b>▶ Start</b>.</>,
    howItGoes: "How the test is going",
    bestBox: "The best creature",
    bestOf: (generation: number) => `The best of generation ${generation}`,
    close: "Close",
    trail: "On the map, the white line is its path: it leaves the white dot and ends in the circle.",
    copiesTitle: (copies: number) => `Does it always do the same? ${copies} copies of its genes`,
    copiesHelp: "The copies have exactly its genes, without mutations, and start where everyone starts. If nearly all of them do the same, its way of moving is in its genes; if not, it was lucky.",
    controls: "Controls and charts",
    prepareTitle: "1. Set up the experiment",
    start: "▶ Start",
    again: "↺ Set up another test",
    pause: "⏸ Pause",
    resume: "▶ Continue",
    showBest: "👀 See the best one",
    noBest: "There is no creature to compare yet: let the test run for a few steps.",
    pending: <>You have changed the options. Press <b>Set up another test</b> to try them.</>,
    startError: "It could not start. Try again, or tell your teacher.",
    observe: "2. Observe",
    generationOf: (generation: number, max: number) => <>Generation <b>{generation}</b> of {max}</>,
    speed: "Speed",
    generation: "Generation",
    previous: "Previous test",
    activities: "Activities",
    activitiesIntro: "Before each test, write what you think will happen. Then check it and write down what you saw. What you write here is not saved: copy it into your notebook before closing the page.",
    chance: "Every time you start, the creatures are different: their genes are chosen at random. If a result surprises you, repeat the test.",
    teacher: "For teachers: the model",
  },
  ca: {
    speeds: [{ value: "slow", label: "Lenta" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Ràpida" }] as { value: GenerationsSpeed; label: string }[],
    world: "El món",
    worldMap: "Mapa del món amb les criatures",
    previewNote: <><b>Vista prèvia:</b> així comença. Prem <b>▶ Comença</b>.</>,
    howItGoes: "Com va la prova",
    bestBox: "La millor criatura",
    bestOf: (generation: number) => `La millor de la generació ${generation}`,
    close: "Tanca",
    trail: "Al mapa, la línia blanca és el seu camí: surt del punt blanc i acaba al cercle.",
    copiesTitle: (copies: number) => `Ho fa sempre igual? ${copies} còpies dels seus gens`,
    copiesHelp: "Les còpies tenen exactament els seus gens, sense mutacions, i comencen on comencen totes. Si gairebé totes fan el mateix, la seva manera de moure's és als gens; si no, va tenir sort.",
    controls: "Controls i gràfiques",
    prepareTitle: "1. Prepara l'experiment",
    start: "▶ Comença",
    again: "↺ Prepara una altra prova",
    pause: "⏸ Pausa",
    resume: "▶ Continua",
    showBest: "👀 Mira la millor",
    noBest: "Encara no hi ha cap criatura per comparar: deixa córrer la prova uns quants passos.",
    pending: <>Has canviat les opcions. Prem <b>Prepara una altra prova</b> per provar-les.</>,
    startError: "No s'ha pogut començar. Torna-ho a provar, o avisa el teu professor o professora.",
    observe: "2. Observa",
    generationOf: (generation: number, max: number) => <>Generació <b>{generation}</b> de {max}</>,
    speed: "Velocitat",
    generation: "Generació",
    previous: "Prova anterior",
    activities: "Activitats",
    activitiesIntro: "Abans de cada prova, escriu què creus que passarà. Després comprova-ho i anota el que has vist. El que escrius aquí no es desa: copia-ho al teu quadern abans de tancar la pàgina.",
    chance: "Cada vegada que comences, les criatures són diferents: els seus gens es trien a l'atzar. Si un resultat et sorprèn, repeteix la prova.",
    teacher: "Per al professorat: el model",
  },
};

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

const sameOptions = <O extends Record<string, string>>(a: O, b: O) => Object.keys(a).every((key) => a[key] === b[key]);

export default function EvolutionApp<O extends Record<string, string>, S extends Score, I = unknown>(
  { config, lang = "es" }: { config: EvolutionConfig<O, S, I>; lang?: AulaLang },
) {
  const t = TEXT[lang];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<GenerationsWorld<S, I> | null>(null);
  const [state, setState] = useState<GenerationsState<S> | null>(null);
  const [options, setOptions] = useState<O>(config.defaultOptions);
  // the options of the world on screen, a preview or a run: the preview of the defaults at first
  const [runOptions, setRunOptions] = useState<O>(config.defaultOptions);
  // the run before it, in grey on the chart
  const [previous, setPrevious] = useState<{
    history: readonly GenerationPoint<S>[]; options: O; mapChangedAt: number | null;
  } | null>(null);
  const [speed, setSpeed] = useState<GenerationsSpeed>("normal");
  const [startError, setStartError] = useState<string | null>(null);
  // the best creature the student asked to see, with the settings of its run for the copies
  const [shownBest, setShownBest] = useState<{ best: BestCreature<I>; overrides: SimulationOverrides } | null>(null);
  const [noBest, setNoBest] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const world = new GenerationsWorld<S, I>(canvas, {
      measure: config.measure, maxGenerations: config.maxGenerations, best: config.best?.rule, colorOf: config.colorOf, showZoneNumbers: config.showZoneNumbers,
    });
    worldRef.current = world;
    const unsubscribe = world.subscribe(setState);
    // the world fills its square; repaint it when the square changes size
    const observer = new ResizeObserver(() => world.redraw());
    observer.observe(canvas);
    // the defaults are tuned to start; if they ever do not, the world stays empty until Preparar
    try {
      world.preview(config.overrides(config.defaultOptions));
    } catch (error) {
      console.warn("aula:", reason(error));
    }
    return () => {
      observer.disconnect();
      unsubscribe();
      world.destroy();
      worldRef.current = null;
    };
  }, [config]);

  // the first generation with these options, paused; a run that had generations goes to grey on the chart
  const prepare = (next: O) => {
    const world = worldRef.current;
    if (!world) return;
    const current = world.getState();
    try {
      world.preview(config.overrides(next));
    } catch (error) {
      setStartError(reason(error));
      return;
    }
    if (runOptions && current.history.length > 0) {
      setPrevious({ history: current.history, options: runOptions, mapChangedAt: current.mapChangedAt });
    }
    setStartError(null);
    setRunOptions(next);
    setShownBest(null);
  };

  // while the world is a preview it follows the options; during a run they wait for the next one
  const changeOption = (next: O) => {
    setOptions(next);
    if (worldRef.current?.getState().preview) prepare(next);
  };

  const start = () => {
    const world = worldRef.current;
    if (!world) return;
    world.setSpeed(speed);
    world.resume();
  };

  const togglePause = () => {
    const world = worldRef.current;
    if (!world || !state) return;
    if (state.running) world.pause(); else world.resume();
    setShownBest(null);
  };

  const showBest = () => {
    const best = worldRef.current?.getBest() ?? null;
    setNoBest(best === null);
    setShownBest(best && { best, overrides: config.overrides(runOptions) });
  };

  const changeMap = () => {
    if (config.mapChange) worldRef.current?.changeMap(config.mapChange.overrides(runOptions));
  };

  const changeSpeed = (value: GenerationsSpeed) => {
    setSpeed(value);
    worldRef.current?.setSpeed(value);
  };

  const preview = state === null || state.preview;
  const started = runOptions !== null && state !== null && !state.preview && state.generation > 0;
  const ended = state !== null && (state.extinct || state.finished);
  // only while the world stands still: it is the path the creatures on screen followed
  const best = started && !state.running ? shownBest : null;
  const pendingChanges = !preview && runOptions !== null && !sameOptions(options, runOptions);
  const last = state?.history[state.history.length - 1];
  const describe = (o: O) => config.choices
    .map((choice) => choice.options.find((option) => option.value === o[choice.key])?.label.toLowerCase())
    .join(", ");

  return (
    <AulaLangProvider lang={lang}>
    <main lang={lang} className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <header className="border-b border-[#ddd] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <AulaNav current={config.path} />
          <h1 className="text-2xl font-bold">{config.title}</h1>
          <div className="mt-1 space-y-1 text-[#444]">{config.intro}</div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label={t.world}>
          {/* in one column the world leaves room for the controls below it */}
          <div className="relative mx-auto max-w-[55vh] lg:max-w-none">
            <canvas
              ref={canvasRef}
              className="aspect-square w-full rounded-lg border border-[#bbb] bg-world"
              aria-label={t.worldMap}
            />
            {best && <BestTrail best={best.best} />}
            {preview && (
              <p className="absolute left-2 top-2 rounded bg-white/90 px-3 py-1 text-sm shadow" role="status">
                {t.previewNote}
              </p>
            )}
          </div>
          <div className="mt-2 text-sm text-[#444]">{config.legend}</div>

          <ul className="mt-3 grid grid-cols-3 gap-2 text-center" aria-label={t.howItGoes}>
            {state && config.counters(last, state).map(({ label, value }) => (
              <li key={label} className="rounded-lg border border-[#ddd] bg-white px-2 py-2">
                <span className="block text-sm">{label}</span>
                <span className="block text-2xl font-bold tabular-nums">{started ? value : "–"}</span>
              </li>
            ))}
          </ul>

          {best && config.best && (
            <div className="mt-4 rounded-lg border-2 border-[#2348c4] bg-white p-4" aria-label={t.bestBox}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                  <span className="inline-block h-4 w-4 rounded-sm border border-[#888]" style={{ background: best.best.color }} aria-hidden />
                  {t.bestOf(best.best.generation)}
                </h2>
                <button type="button" onClick={() => setShownBest(null)} className="text-sm text-[#2348c4] underline hover:no-underline">
                  {t.close}
                </button>
              </div>
              <div className="mt-1 space-y-1 text-sm">{config.best.describe(best.best)}</div>
              <p className="mt-1 text-sm text-[#444]">
                {t.trail}
              </p>
              <h3 className="mt-4 font-bold">{t.copiesTitle(config.best.copies)}</h3>
              <p className="mb-2 text-sm text-[#444]">
                {t.copiesHelp}
              </p>
              <CopiesReplay
                overrides={best.overrides}
                best={best.best}
                copies={config.best.copies}
                measure={config.measure}
                result={config.best.replayResult}
              />
            </div>
          )}
        </section>

        <section aria-label={t.controls}>
          <Panel title={t.prepareTitle}>
            {config.choices.map((choice) => (
              <Segmented
                key={choice.key}
                name={choice.key}
                title={choice.title}
                help={choice.help}
                value={options[choice.key]}
                options={choice.options}
                onChange={(value) => changeOption({ ...options, [choice.key]: value })}
              />
            ))}
            <div className="flex flex-wrap items-center gap-3">
              {preview ? (
                <button type="button" onClick={start} disabled={state === null} className={BUTTON_PRIMARY}>
                  {t.start}
                </button>
              ) : (
                <button type="button" onClick={() => prepare(options)} className={BUTTON_PRIMARY}>
                  {t.again}
                </button>
              )}
              {started && (
                <button type="button" onClick={togglePause} disabled={ended} className={BUTTON_SECONDARY}>
                  {state.running ? t.pause : t.resume}
                </button>
              )}
              {config.best && started && !state.running && !best && (
                <button type="button" onClick={showBest} className={BUTTON_SECONDARY}>{t.showBest}</button>
              )}
            </div>
            <div className="mt-2 space-y-2">
              {noBest && started && !state.running && !best && (
                <Note kind="info">{t.noBest}</Note>
              )}
              {pendingChanges && (
                <Note kind="warning">{t.pending}</Note>
              )}
              {startError && (
                <p className="rounded bg-[#fde8e8] px-3 py-2 text-sm" role="alert">
                  {t.startError}
                  <span className="mt-1 block text-xs text-[#666]">{startError}</span>
                </p>
              )}
            </div>
          </Panel>

          <Panel
            title={t.observe}
            aside={
              <p className="tabular-nums">
                {t.generationOf(started ? state.generation : 0, config.maxGenerations)}
              </p>
            }
          >
            <div className="mb-3 max-w-xs">
              <Segmented name="speed" title={t.speed} value={speed} options={t.speeds} onChange={changeSpeed} />
            </div>
            {started && !ended && (
              <div className="mb-3 h-2 overflow-hidden rounded bg-[#e5e5e5]" aria-hidden>
                <div className="h-full bg-[#9a9a9a]" style={{ width: `${(state.step / state.stepsPerGen) * 100}%` }} />
              </div>
            )}
            {config.mapChange && started && !ended && state.mapChangedAt === null && (
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <button type="button" onClick={changeMap} className={BUTTON_SECONDARY}>{config.mapChange.label}</button>
                <p className="min-w-48 flex-1 text-sm text-[#444]">{config.mapChange.help}</p>
              </div>
            )}
            <GenerationChart
              history={state?.history ?? []}
              previous={previous?.history ?? null}
              markers={config.mapChange ? [
                ...(state?.mapChangedAt != null ? [{ generation: state.mapChangedAt, label: config.mapChange.marker }] : []),
                ...(previous?.mapChangedAt != null ? [{ generation: previous.mapChangedAt, label: config.mapChange.marker, previous: true }] : []),
              ] : undefined}
              series={config.series}
              maxGenerations={config.maxGenerations}
              label={config.chartLabel}
              axisLabel={t.generation}
              together={config.together !== undefined}
              title={config.together}
            />
            {previous && (
              <p className="mt-1 flex items-center gap-2 text-sm text-[#555]">
                <svg width="28" height="8" aria-hidden><line x1="0" y1="4" x2="28" y2="4" stroke="#a8a8a8" strokeWidth="2" strokeDasharray="5 3" /></svg>
                {t.previous}: {describe(previous.options)}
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
        <h2 id="actividades" className="mb-3 text-xl font-bold">{t.activities}</h2>
        <p className="mb-4 text-[#444]">{t.activitiesIntro}</p>
        <ol className="grid gap-4 md:grid-cols-2">{config.activities}</ol>
        <p className="mt-6 text-sm text-[#666]">{t.chance}</p>

        <details className="mt-8 rounded-lg border border-[#ddd] bg-white p-4 text-sm">
          <summary className="cursor-pointer font-bold">{t.teacher}</summary>
          <div className="mt-3 space-y-3">{config.teacher}</div>
        </details>
      </section>
    </main>
    </AulaLangProvider>
  );
}
