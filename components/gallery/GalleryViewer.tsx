"use client";

import { useEffect, useRef, useState } from "react";
import GalleryWorld, { GallerySpeed, GalleryState } from "@/simulation/gallery/GalleryWorld";
import { GalleryEntry, galleryFolder, Texts } from "@/simulation/gallery/catalog";
import type { InitialConditions } from "@/simulation/gallery/describeSimulation";
import { simulatorUrl, storePendingSimulation } from "@/components/headless/pendingSimulation";
import { BUTTON_PRIMARY, BUTTON_SECONDARY, Note, Panel, Segmented } from "@/components/aula/AulaUi";
import { Translate, useLang, useT } from "@/components/i18n/useLang";
import { Words } from "@/components/i18n/lang";
import GalleryHeader from "./GalleryHeader";

/*
/galeria/<slug>: a simulation of the gallery. The world, paused at its first stage, with Reanudar /
Pausa and four speeds; buttons to jump to the other stages of the same run (later generations, so
that nobody waits hours for evolution); what it wants to show, its initial conditions and what
happens; and a button that opens the stage on screen in the simulator, to go on working with it. It
follows the language of the app; the initial conditions come in each language from the page.
*/

const SPEEDS: { value: GallerySpeed; label: Words }[] = [
  { value: "slow", label: { en: "Slow", es: "Lenta", ca: "Lenta" } },
  { value: "normal", label: { en: "Normal", es: "Normal", ca: "Normal" } },
  { value: "fast", label: { en: "Fast", es: "Rápida", ca: "Ràpida" } },
  { value: "fastest", label: { en: "Very fast", es: "Muy rápida", ca: "Molt ràpida" } },
];

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function GalleryViewer({ entry, conditions }: { entry: GalleryEntry; conditions: Texts<InitialConditions> }) {
  const t = useT();
  const lang = useLang();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<GalleryWorld | null>(null);
  // the text of each stage, once fetched
  const texts = useRef(new Map<string, string>());
  const [state, setState] = useState<GalleryState | null>(null);
  const [stage, setStage] = useState(0);
  const [speed, setSpeed] = useState<GallerySpeed>("normal");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const stageText = async (index: number): Promise<string> => {
    const file = entry.stages[index].file;
    const cached = texts.current.get(file);
    if (cached) return cached;
    const response = await fetch(`${galleryFolder(entry.slug)}/${file}`);
    if (!response.ok) {
      throw new Error(t({ en: "could not download {file} ({status})", es: "no se ha podido descargar {file} ({status})", ca: "no s'ha pogut baixar {file} ({status})" }, { file, status: response.status }));
    }
    const text = await response.text();
    texts.current.set(file, text);
    return text;
  };

  const loadStage = async (index: number) => {
    setLoading(true);
    try {
      const text = await stageText(index);
      const world = worldRef.current;
      if (!world) return;
      world.load(text);
      setStage(index);
      setError(null);
    } catch (e) {
      setError(t({ en: "Could not load the simulation: {error}", es: "No se ha podido cargar la simulación: {error}", ca: "No s'ha pogut carregar la simulació: {error}" }, { error: reason(e) }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const world = new GalleryWorld(canvas);
    worldRef.current = world;
    const unsubscribe = world.subscribe(setState);
    const observer = new ResizeObserver(() => world.redraw());
    observer.observe(canvas);
    loadStage(0);
    return () => {
      observer.disconnect();
      unsubscribe();
      world.destroy();
      worldRef.current = null;
    };
    // the entry of a page never changes; loadStage only reads refs and the entry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry]);

  const togglePause = () => {
    const world = worldRef.current;
    if (!world || !state) return;
    if (state.running) world.pause(); else world.resume();
  };

  const changeSpeed = (value: GallerySpeed) => {
    setSpeed(value);
    worldRef.current?.setSpeed(value);
  };

  const openInSimulator = async () => {
    try {
      const text = await stageText(stage);
      await storePendingSimulation({ name: `${entry.title[lang]} - ${entry.stages[stage].label[lang]}.sim`, text });
      window.location.href = simulatorUrl();
    } catch (e) {
      setError(t({ en: "Could not open it in the simulator: {error}", es: "No se ha podido abrir en el simulador: {error}", ca: "No s'ha pogut obrir al simulador: {error}" }, { error: reason(e) }));
    }
  };

  const running = state?.running ?? false;
  const last = state?.last;
  const survival = last && last.population > 0 ? Math.round((last.survivors / last.population) * 100) : undefined;

  return (
    <main lang={lang} className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <GalleryHeader
        back={{ href: "/galeria", label: t({ en: "Simulation gallery", es: "Galería de simulaciones", ca: "Galeria de simulacions" }) }}
        title={entry.title[lang]}
        tabTitle={{
          en: `${entry.title.en} · Simulation gallery`,
          es: `${entry.title.es} · Galería de simulaciones`,
          ca: `${entry.title.ca} · Galeria de simulacions`,
        }}
      >
        <p className="mt-1 text-[#444]">{entry.summary[lang]}</p>
      </GalleryHeader>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label={t({ en: "The simulation", es: "La simulación", ca: "La simulació" })}>
          <div className="relative mx-auto max-w-[55vh] lg:max-w-none">
            <canvas
              ref={canvasRef}
              className="aspect-square w-full rounded-lg border border-[#bbb] bg-world"
              aria-label={t({ en: "The world of the simulation", es: "El mundo de la simulación", ca: "El món de la simulació" })}
            />
            {loading && (
              <p className="absolute left-2 top-2 rounded bg-white/90 px-3 py-1 text-sm shadow" role="status">{t({ en: "Loading…", es: "Cargando…", ca: "Carregant…" })}</p>
            )}
          </div>
          {entry.legend && (
            <div className="mt-2 space-y-1 text-sm text-[#444]">
              {entry.legend[lang].map((line, i) => <p key={i}>{line}</p>)}
            </div>
          )}

          <ul className={`mt-3 grid gap-2 text-center ${state?.continuous ? "grid-cols-6 *:col-span-2 *:nth-[-n+2]:col-span-3" : "grid-cols-3"}`} aria-label={t({ en: "How it is going", es: "Cómo va", ca: "Com va" })}>
            <Counter label={t({ en: "Generation", es: "Generación", ca: "Generació" })} value={state?.loaded ? String(state.generation) : "…"} />
            <Counter
              label={t({ en: "Step", es: "Paso", ca: "Pas" })}
              value={state?.loaded ? t({ en: "{step} of {steps}", es: "{step} de {steps}", ca: "{step} de {steps}" }, { step: state.step, steps: state.stepsPerGen }) : "…"}
            />
            {state?.continuous ? (
              <>
                <Counter label={t({ en: "Plants", es: "Plantas", ca: "Plantes" })} value={String(state.plants)} />
                <Counter label={t({ en: "Herbivores", es: "Herbívoros", ca: "Herbívors" })} value={String(state.herbivores)} />
                <Counter label={t({ en: "Carnivores", es: "Carnívoros", ca: "Carnívors" })} value={String(state.carnivores)} />
              </>
            ) : <Counter
              label={last
                ? t({ en: "Survivors (gen. {gen})", es: "Supervivientes (gen. {gen})", ca: "Supervivents (gen. {gen})" }, { gen: last.generation })
                : t({ en: "Survivors", es: "Supervivientes", ca: "Supervivents" })}
              value={survival !== undefined ? `${survival} %` : "…"}
            />}
          </ul>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={BUTTON_PRIMARY} onClick={togglePause} disabled={!state?.loaded || loading}>
              {running ? t({ en: "⏸ Pause", es: "⏸ Pausa", ca: "⏸ Pausa" }) : t({ en: "▶ Resume", es: "▶ Reanudar", ca: "▶ Reprèn" })}
            </button>
            <button type="button" className={BUTTON_SECONDARY} onClick={() => loadStage(stage)} disabled={loading}>
              {t({ en: "↺ Start again", es: "↺ Volver a empezar", ca: "↺ Torna a començar" })}
            </button>
          </div>
          <div className="mt-4">
            <Segmented
              name="speed"
              title={t({ en: "Speed", es: "Velocidad", ca: "Velocitat" })}
              value={speed}
              options={SPEEDS.map((option) => ({ value: option.value, label: t(option.label) }))}
              onChange={changeSpeed}
            />
          </div>

          {entry.stages.length > 1 && (
            <fieldset className="mb-4">
              <legend className="mb-1 font-bold">
                {t({ en: "Jump to another moment of the same simulation", es: "Saltar a otro momento de la misma simulación", ca: "Salta a un altre moment de la mateixa simulació" })}
              </legend>
              <p className="mb-2 text-sm text-[#555]">
                {t({ en: "Evolution is slow: these are moments saved from the same test, to see the before and the after without waiting.", es: "La evolución es lenta: estos son momentos guardados de la misma prueba, para ver el antes y el después sin esperar.", ca: "L'evolució és lenta: aquests són moments desats de la mateixa prova, per veure l'abans i el després sense esperar." })}
              </p>
              <div className="flex flex-wrap gap-2">
                {entry.stages.map((s, i) => (
                  <button
                    key={s.file}
                    type="button"
                    aria-pressed={i === stage}
                    onClick={() => loadStage(i)}
                    disabled={loading}
                    className={`min-h-11 rounded-lg border px-4 py-2 ${i === stage ? "border-[#2348c4] bg-[#2348c4] font-bold text-white" : "border-[#9a9a9a] bg-white hover:bg-[#eef1fb]"}`}
                  >
                    {s.label[lang]}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {error && <Note kind="bad">{error}</Note>}

          <Panel title={t({ en: "Work with it", es: "Trabajar con ella", ca: "Treballa-hi" })}>
            <p className="mb-3 text-sm text-[#444]">
              {t({ en: "Open the moment you are watching ({stage}) in the simulator, with all its settings, to change them, follow the evolution or save it.", es: "Abre el momento que estás viendo ({stage}) en el simulador, con todos sus ajustes, para cambiarlos, seguir la evolución o guardarla.", ca: "Obre el moment que estàs veient ({stage}) al simulador, amb tots els seus ajustos, per canviar-los, seguir l'evolució o desar-la." }, { stage: entry.stages[stage].label[lang].toLowerCase() })}
            </p>
            <button type="button" className={BUTTON_PRIMARY} onClick={openInSimulator} disabled={loading}>
              {t({ en: "Open in the simulator", es: "Abrir en el simulador", ca: "Obre al simulador" })}
            </button>
          </Panel>
        </section>

        <section aria-label={t({ en: "Explanation", es: "Explicación", ca: "Explicació" })}>
          {entry.provisional && (
            <div className="mb-4">
              <Note kind="warning">
                {t({ en: "A provisional simulation, to try the gallery.", es: "Simulación provisional, para probar la galería.", ca: "Simulació provisional, per provar la galeria." })}
              </Note>
            </div>
          )}
          <Panel title={t({ en: "🎯 Goal", es: "🎯 Objetivo", ca: "🎯 Objectiu" })}>
            <p>{entry.goal[lang]}</p>
          </Panel>

          <Panel title={t({ en: "🧪 Initial conditions", es: "🧪 Condiciones iniciales", ca: "🧪 Condicions inicials" })}>
            <Conditions conditions={conditions[lang]} t={t} />
          </Panel>

          <Panel title={t({ en: "📈 How it develops", es: "📈 Cómo se desarrolla", ca: "📈 Com es desenvolupa" })}>
            <div className="space-y-2">
              {entry.development[lang].map((paragraph, i) => <p key={i}>{paragraph}</p>)}
            </div>
          </Panel>

          {entry.tryIt && entry.tryIt[lang].length > 0 && (
            <Panel title={t({ en: "🔧 To try in the simulator", es: "🔧 Para probar en el simulador", ca: "🔧 Per provar al simulador" })}>
              <ul className="list-disc space-y-1 pl-5">
                {entry.tryIt[lang].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Panel>
          )}
        </section>
      </div>
    </main>
  );
}

function Counter({ label, value }: { label: string; value: string }) {
  return (
    <li className="rounded-lg border border-[#ddd] bg-white px-2 py-2">
      <div className="text-xs text-[#555]">{label}</div>
      <div className="text-lg font-bold">{value}</div>
    </li>
  );
}

function Conditions({ conditions: c, t }: { conditions: InitialConditions; t: Translate }) {
  const rows: [string, string][] = [
    [t({ en: "World", es: "Mundo", ca: "Món" }), t({ en: "{size} × {size} cells", es: "{size} × {size} casillas", ca: "{size} × {size} caselles" }, { size: c.size })],
    [t({ en: "Simulation", es: "Simulación", ca: "Simulació" }), t({ en: "{kind}, {steps} steps per generation", es: "{kind}, {steps} pasos por generación", ca: "{kind}, {steps} passos per generació" }, { kind: c.kind, steps: c.stepsPerGen })],
    [t({ en: "Initial population", es: "Población inicial", ca: "Població inicial" }), t({ en: "{count} creatures", es: "{count} criaturas", ca: "{count} criatures" }, { count: c.initialPopulation })],
    [t({ en: "How they are born", es: "Cómo nacen", ca: "Com neixen" }), c.population],
    ...(c.selection ? [[t({ en: "Selection", es: "Selección", ca: "Selecció" }), c.selection] as [string, string]] : []),
    [
      t({ en: "Mutations", es: "Mutaciones", ca: "Mutacions" }),
      t({ en: "{mutation} probability that a child has a mutated gene", es: "{mutation} de probabilidad de que un hijo tenga un gen mutado", ca: "{mutation} de probabilitat que un fill tingui un gen mutat" }, { mutation: c.mutation }),
    ],
    [
      t({ en: "Metabolism", es: "Metabolismo", ca: "Metabolisme" }),
      c.metabolism
        ? t({ en: "Yes: they eat, spend energy and can starve", es: "Sí: comen, gastan energía y pueden morir de hambre", ca: "Sí: mengen, gasten energia i poden morir de gana" })
        : t({ en: "No", es: "No", ca: "No" }),
    ],
    [t({ en: "Map", es: "Mapa", ca: "Mapa" }), c.map.length ? c.map.join(", ") : t({ en: "empty", es: "vacío", ca: "buit" })],
  ];
  if (c.species.length) rows.push([t({ en: "Species", es: "Especies", ca: "Espècies" }), c.species.join(", ")]);
  return (
    <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-bold">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer">
          {t({ en: "Sensors ({sensors}) and actions ({actions})", es: "Sensores ({sensors}) y acciones ({actions})", ca: "Sensors ({sensors}) i accions ({actions})" }, { sensors: c.sensors.length, actions: c.actions.length })}
        </summary>
        <p className="mt-2"><b>{t({ en: "Sensors:", es: "Sensores:", ca: "Sensors:" })}</b> {c.sensors.join(", ")}</p>
        <p className="mt-1"><b>{t({ en: "Actions:", es: "Acciones:", ca: "Accions:" })}</b> {c.actions.join(", ")}</p>
      </details>
    </>
  );
}
