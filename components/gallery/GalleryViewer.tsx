"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import GalleryWorld, { GallerySpeed, GalleryState } from "@/simulation/gallery/GalleryWorld";
import { GalleryEntry, galleryFolder } from "@/simulation/gallery/catalog";
import type { InitialConditions } from "@/simulation/gallery/describeSimulation";
import { simulatorUrl, storePendingSimulation } from "@/components/headless/pendingSimulation";
import { BUTTON_PRIMARY, BUTTON_SECONDARY, Note, Panel, Segmented } from "@/components/aula/AulaUi";

/*
/galeria/<slug>: a simulation of the gallery. The world, paused at its first stage, with Reanudar /
Pausa and four speeds; buttons to jump to the other stages of the same run (later generations, so
that nobody waits hours for evolution); what it wants to show, its initial conditions and what
happens; and a button that opens the stage on screen in the simulator, to go on working with it.
*/

const SPEEDS: { value: GallerySpeed; label: string }[] = [
  { value: "slow", label: "Lenta" },
  { value: "normal", label: "Normal" },
  { value: "fast", label: "Rápida" },
  { value: "fastest", label: "Muy rápida" },
];

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function GalleryViewer({ entry, conditions }: { entry: GalleryEntry; conditions: InitialConditions }) {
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
    if (!response.ok) throw new Error(`no se ha podido descargar ${file} (${response.status})`);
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
      setError(`No se ha podido cargar la simulación: ${reason(e)}`);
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
      await storePendingSimulation({ name: `${entry.title} - ${entry.stages[stage].label}.sim`, text });
      window.location.href = simulatorUrl();
    } catch (e) {
      setError(`No se ha podido abrir en el simulador: ${reason(e)}`);
    }
  };

  const running = state?.running ?? false;
  const last = state?.last;
  const survival = last && last.population > 0 ? Math.round((last.survivors / last.population) * 100) : undefined;

  return (
    <main lang="es" className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <header className="border-b border-[#ddd] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <nav className="mb-2 text-sm">
            <Link href="/galeria" className="text-[#2348c4] underline hover:no-underline">← Galería de simulaciones</Link>
          </nav>
          <h1 className="text-2xl font-bold">{entry.title}</h1>
          <p className="mt-1 text-[#444]">{entry.summary}</p>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label="La simulación">
          <div className="relative mx-auto max-w-[55vh] lg:max-w-none">
            <canvas
              ref={canvasRef}
              className="aspect-square w-full rounded-lg border border-[#bbb] bg-world"
              aria-label="El mundo de la simulación"
            />
            {loading && (
              <p className="absolute left-2 top-2 rounded bg-white/90 px-3 py-1 text-sm shadow" role="status">Cargando…</p>
            )}
          </div>
          {entry.legend && (
            <div className="mt-2 space-y-1 text-sm text-[#444]">
              {entry.legend.map((line, i) => <p key={i}>{line}</p>)}
            </div>
          )}

          <ul className="mt-3 grid grid-cols-3 gap-2 text-center" aria-label="Cómo va">
            <Counter label="Generación" value={state?.loaded ? String(state.generation) : "…"} />
            <Counter label="Paso" value={state?.loaded ? `${state.step} de ${state.stepsPerGen}` : "…"} />
            <Counter
              label={last ? `Supervivientes (gen. ${last.generation})` : "Supervivientes"}
              value={survival !== undefined ? `${survival} %` : "…"}
            />
          </ul>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={BUTTON_PRIMARY} onClick={togglePause} disabled={!state?.loaded || loading}>
              {running ? "⏸ Pausa" : "▶ Reanudar"}
            </button>
            <button type="button" className={BUTTON_SECONDARY} onClick={() => loadStage(stage)} disabled={loading}>
              ↺ Volver a empezar
            </button>
          </div>
          <div className="mt-4">
            <Segmented name="speed" title="Velocidad" value={speed} options={SPEEDS} onChange={changeSpeed} />
          </div>

          {entry.stages.length > 1 && (
            <fieldset className="mb-4">
              <legend className="mb-1 font-bold">Saltar a otro momento de la misma simulación</legend>
              <p className="mb-2 text-sm text-[#555]">
                La evolución es lenta: estos son momentos guardados de la misma prueba, para ver el antes y el después sin esperar.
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
                    {s.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {error && <Note kind="bad">{error}</Note>}

          <Panel title="Trabajar con ella">
            <p className="mb-3 text-sm text-[#444]">
              Abre el momento que estás viendo ({entry.stages[stage].label.toLowerCase()}) en el simulador, con todos
              sus ajustes, para cambiarlos, seguir la evolución o guardarla.
            </p>
            <button type="button" className={BUTTON_PRIMARY} onClick={openInSimulator} disabled={loading}>
              Abrir en el simulador
            </button>
          </Panel>
        </section>

        <section aria-label="Explicación">
          {entry.provisional && (
            <div className="mb-4">
              <Note kind="warning">Simulación provisional, para probar la galería.</Note>
            </div>
          )}
          <Panel title="🎯 Objetivo">
            <p>{entry.goal}</p>
          </Panel>

          <Panel title="🧪 Condiciones iniciales">
            <Conditions conditions={conditions} />
          </Panel>

          <Panel title="📈 Cómo se desarrolla">
            <div className="space-y-2">
              {entry.development.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
            </div>
          </Panel>

          {entry.tryIt && entry.tryIt.length > 0 && (
            <Panel title="🔧 Para probar en el simulador">
              <ul className="list-disc space-y-1 pl-5">
                {entry.tryIt.map((line, i) => <li key={i}>{line}</li>)}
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

function Conditions({ conditions: c }: { conditions: InitialConditions }) {
  const rows: [string, string][] = [
    ["Mundo", `${c.size} × ${c.size} casillas`],
    ["Simulación", `${c.kind}, ${c.stepsPerGen} pasos por generación`],
    ["Población inicial", `${c.initialPopulation} criaturas`],
    ["Cómo nacen", c.population],
    ["Selección", c.selection],
    ["Mutaciones", `${c.mutation} de probabilidad de que un hijo tenga un gen mutado`],
    ["Metabolismo", c.metabolism ? "Sí: comen, gastan energía y pueden morir de hambre" : "No"],
    ["Mapa", c.map.length ? c.map.join(", ") : "vacío"],
  ];
  if (c.species.length) rows.push(["Especies", c.species.join(", ")]);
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
        <summary className="cursor-pointer">Sensores ({c.sensors.length}) y acciones ({c.actions.length})</summary>
        <p className="mt-2"><b>Sensores:</b> {c.sensors.join(", ")}</p>
        <p className="mt-1"><b>Acciones:</b> {c.actions.join(", ")}</p>
      </details>
    </>
  );
}
