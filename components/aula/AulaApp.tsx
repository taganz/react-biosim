"use client";

import { useEffect, useRef, useState } from "react";
import AulaWorld, { AulaSpeed, AulaState } from "@/simulation/aula/AulaWorld";
import {
  AULA_DEFAULT_OPTIONS, AulaCounts, AulaKind, AulaOptions, AulaSpecies, aulaSpecies, readAulaBase,
} from "@/simulation/aula/aulaScenario";
import AulaChart, { AulaSeries } from "./AulaChart";
import { AulaNav, Segmented } from "./AulaUi";

/*
The /aula page: a food chain for secondary-school students to use on their own. Three settings,
start / pause, speed, the world, a chart per kind and a guide with activities. All text is in
Spanish. The engine runs through AulaWorld, without the store of the main app.

The scenario is public/aula/escenario.sim, loaded when the page opens: a teacher tunes it in the main
app and saves it there. The teachers' section at the bottom shows its species and can load another
.sim for this browser only.

The world is never hidden: before each run it shows how it starts, paused (a preview), and follows
the options while the student chooses them. Empezar runs that same world.
*/

/** where the page takes its scenario from */
const SCENARIO_URL = "/aula/escenario.sim";

/** the scenario the next run starts from, as the teachers' section describes it */
type ScenarioInfo = {
  /** file: public/aula/escenario.sim; upload: a file chosen in the teachers' section; builtIn: the code's own */
  source: "file" | "upload" | "builtIn";
  name: string;
  species: AulaSpecies[];
  /** why the file could not be used, when it could not */
  problem?: string;
  /** increases with every new scenario, to tell whether the run on screen uses the current one */
  id: number;
};

const KIND_LABELS: Record<AulaKind, string> = {
  plants: "🌱 planta", herbivores: "🐰 herbívoro", carnivores: "🐺 carnívoro", other: "otro (no come ni hace la fotosíntesis)",
};

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

const NAMES: Record<keyof AulaCounts, { none: string; many: string; emoji: string }> = {
  plants: { none: "No queda ninguna planta", many: "Plantas", emoji: "🌱" },
  herbivores: { none: "No queda ningún herbívoro", many: "Herbívoros", emoji: "🐰" },
  carnivores: { none: "No queda ningún carnívoro", many: "Carnívoros", emoji: "🐺" },
};

// readable on the light chart; the world itself draws shades of the same hues
const SERIES: AulaSeries[] = [
  { key: "plants", label: "🌱 Plantas", color: "#1f8a1f" },
  { key: "herbivores", label: "🐰 Herbívoros", color: "#2348c4" },
  { key: "carnivores", label: "🐺 Carnívoros", color: "#c42323" },
];

type Choice<K extends keyof AulaOptions> = { value: AulaOptions[K]; label: string };

const CHOICES: { [K in keyof AulaOptions]: { title: string; help: string; options: Choice<K>[] } } = {
  carnivores: {
    title: "🐺 Carnívoros al empezar",
    help: "Comen herbívoros.",
    options: [{ value: "none", label: "Ninguno" }, { value: "few", label: "Pocos" }, { value: "many", label: "Muchos" }],
  },
  herbivores: {
    title: "🐰 Herbívoros al empezar",
    help: "Comen plantas.",
    options: [{ value: "few", label: "Pocos" }, { value: "normal", label: "Normal" }, { value: "many", label: "Muchos" }],
  },
  rain: {
    title: "🌧️ Lluvia",
    help: "Las plantas necesitan agua para crecer.",
    options: [{ value: "low", label: "Poca" }, { value: "normal", label: "Normal" }, { value: "high", label: "Mucha" }],
  },
};

const SPEEDS: { value: AulaSpeed; label: string }[] = [
  { value: "slow", label: "Lenta" },
  { value: "normal", label: "Normal" },
  { value: "fast", label: "Rápida" },
];

const sameOptions = (a: AulaOptions, b: AulaOptions) =>
  a.carnivores === b.carnivores && a.herbivores === b.herbivores && a.rain === b.rain;

export default function AulaApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<AulaWorld | null>(null);
  const [state, setState] = useState<AulaState | null>(null);
  const [options, setOptions] = useState<AulaOptions>(AULA_DEFAULT_OPTIONS);
  // the options of the world on screen, a preview or a run; null until the first preview
  const [runOptions, setRunOptions] = useState<AulaOptions | null>(null);
  const [speed, setSpeed] = useState<AulaSpeed>("normal");
  const [scenario, setScenario] = useState<ScenarioInfo | null>(null);
  // the scenario of the run on screen
  const [runScenarioId, setRunScenarioId] = useState<number | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const nextScenarioId = useRef(1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const world = new AulaWorld(canvas);
    worldRef.current = world;
    const unsubscribe = world.subscribe(setState);
    // the world fills its square; repaint it when the square changes size
    const observer = new ResizeObserver(() => world.redraw());
    observer.observe(canvas);

    // the scenario of the page; without it the built-in one, which the world starts with
    let cancelled = false;
    const builtIn = (problem?: string): ScenarioInfo => ({
      source: "builtIn", name: "escenario integrado", species: aulaSpecies(world.getBase()), problem, id: 0,
    });
    fetch(SCENARIO_URL, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`no se encuentra ${SCENARIO_URL} (${response.status}).`);
        return response.text();
      })
      .then((text) => {
        if (cancelled) return;
        let base;
        try {
          base = readAulaBase(text);
        } catch (error) {
          throw new Error(`${SCENARIO_URL} no sirve: ${reason(error)}`);
        }
        world.setBase(base);
        setScenario({ source: "file", name: SCENARIO_URL, species: aulaSpecies(base), id: nextScenarioId.current++ });
      })
      .catch((error) => {
        if (cancelled) return;
        console.warn("aula:", reason(error));
        setScenario(builtIn(reason(error)));
      });

    return () => {
      cancelled = true;
      observer.disconnect();
      unsubscribe();
      world.destroy();
      worldRef.current = null;
    };
  }, []);

  // how a run with these options starts, paused
  const prepare = (next: AulaOptions, scenarioId: number) => {
    const world = worldRef.current;
    if (!world) return;
    try {
      world.preview(next);
    } catch (error) {
      setStartError(reason(error));
      return;
    }
    setStartError(null);
    setRunOptions(next);
    setRunScenarioId(scenarioId);
  };

  // while the world is a preview it follows the options; during a run they wait for the next one
  const changeOptions = (next: AulaOptions) => {
    setOptions(next);
    if (scenario && worldRef.current?.getState().preview) prepare(next, scenario.id);
  };

  // a new scenario (the page's file, or one a teacher loads) replaces a preview, not a run
  const scenarioId = scenario?.id;
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const runOptionsRef = useRef(runOptions);
  runOptionsRef.current = runOptions;
  useEffect(() => {
    if (scenarioId === undefined) return;
    const world = worldRef.current;
    if (world && (world.getState().preview || runOptionsRef.current === null)) prepare(optionsRef.current, scenarioId);
  }, [scenarioId]);

  const start = () => {
    const world = worldRef.current;
    if (!world) return;
    world.setSpeed(speed);
    world.resume();
  };

  // a .sim chosen in the teachers' section: the base of the next runs, in this browser until it reloads
  const loadFile = async (file: File) => {
    const world = worldRef.current;
    if (!world) return;
    try {
      const base = readAulaBase(await file.text());
      world.setBase(base);
      setScenario({ source: "upload", name: file.name, species: aulaSpecies(base), id: nextScenarioId.current++ });
    } catch (error) {
      setScenario((prev) => prev && { ...prev, problem: `${file.name} no sirve: ${reason(error)}` });
    }
  };

  const togglePause = () => {
    const world = worldRef.current;
    if (!world || !state) return;
    if (state.running) world.pause(); else world.resume();
  };

  const changeSpeed = (value: AulaSpeed) => {
    setSpeed(value);
    worldRef.current?.setSpeed(value);
  };

  const preview = state === null || state.preview;
  const started = runOptions !== null && state !== null && !state.preview;
  const shown = runOptions !== null && state !== null;
  const pendingChanges = !preview && runOptions !== null
    && (!sameOptions(options, runOptions) || (scenario !== null && runScenarioId !== scenario.id));
  const counts = state?.counts;

  return (
    <main lang="es" className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <header className="border-b border-[#ddd] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <AulaNav current="/aula" />
          <h1 className="text-2xl font-bold">Ecosistema virtual: plantas, herbívoros y carnívoros</h1>
          <p className="mt-1 text-[#444]">
            Cada cuadrado es un ser vivo. Las plantas crecen con el agua de la lluvia, los herbívoros
            se comen las plantas y los carnívoros se comen a los herbívoros. Elige cómo empieza el
            ecosistema, pulsa <b>Empezar</b> y observa qué pasa.
          </p>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label="El ecosistema">
          {/* in one column the world leaves room for the controls below it */}
          <div className="relative mx-auto max-w-[55vh] lg:max-w-none">
            <canvas
              ref={canvasRef}
              className="aspect-square w-full rounded-lg border border-[#bbb] bg-world"
              aria-label="Mapa del ecosistema"
            />
            {!shown && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#c8c8c8]">
                <p className="max-w-xs px-4 text-center text-lg">Preparando el ecosistema…</p>
              </div>
            )}
            {shown && preview && (
              <p className="absolute left-2 top-2 rounded bg-white/90 px-3 py-1 text-sm shadow" role="status">
                <b>Vista previa:</b> así empieza. Pulsa <b>▶ Empezar</b>.
              </p>
            )}
            {/* after everything died the engine has already set up a new world: hide it */}
            {state?.allDead && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#c8c8c8]">
                <p className="max-w-xs px-4 text-center text-lg">
                  Han desaparecido todos los seres vivos el día {state.step}.
                </p>
              </div>
            )}
          </div>

          <ul className="mt-3 grid grid-cols-3 gap-2 text-center" aria-label="Cuántos hay ahora">
            {SERIES.map(({ key }) => (
              <li key={key} className="rounded-lg border border-[#ddd] bg-white px-2 py-2">
                <span className="flex items-center justify-center gap-2 text-sm">
                  <span
                    className="inline-block h-3 w-3 rounded-sm border border-[#888]"
                    style={{ background: state?.colors[key] ?? SERIES.find((s) => s.key === key)!.color }}
                    aria-hidden
                  />
                  {NAMES[key].emoji} {NAMES[key].many}
                </span>
                <span className="block text-2xl font-bold tabular-nums">{shown ? counts?.[key] ?? 0 : "–"}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Controles y gráficas">
          <div className="rounded-lg border border-[#ddd] bg-white p-4">
            <h2 className="mb-3 text-lg font-bold">1. Prepara el ecosistema</h2>
            <Segmented name="carnivores" {...CHOICES.carnivores} value={options.carnivores}
              onChange={(carnivores) => changeOptions({ ...options, carnivores })} />
            <Segmented name="herbivores" {...CHOICES.herbivores} value={options.herbivores}
              onChange={(herbivores) => changeOptions({ ...options, herbivores })} />
            <Segmented name="rain" {...CHOICES.rain} value={options.rain}
              onChange={(rain) => changeOptions({ ...options, rain })} />

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={preview ? start : () => scenario && prepare(options, scenario.id)}
                disabled={scenario === null || !shown}
                className="rounded-lg bg-[#1f8a1f] px-5 py-2 text-lg font-bold text-white hover:bg-[#176b17] disabled:opacity-50"
              >
                {scenario === null ? "Cargando…" : preview ? "▶ Empezar" : "↺ Preparar otra prueba"}
              </button>
              {started && (
                <button
                  type="button"
                  onClick={togglePause}
                  disabled={state.allDead}
                  className="rounded-lg border border-[#9a9a9a] bg-white px-5 py-2 text-lg hover:bg-[#f0f0f0] disabled:opacity-50"
                >
                  {state.running ? "⏸ Pausa" : "▶ Seguir"}
                </button>
              )}
            </div>
            {pendingChanges && (
              <p className="mt-2 rounded bg-[#fff6d6] px-3 py-2 text-sm" role="status">
                Has cambiado las opciones. Pulsa <b>Preparar otra prueba</b> para probarlas.
              </p>
            )}
            {startError && (
              <p className="mt-2 rounded bg-[#fde8e8] px-3 py-2 text-sm" role="alert">
                No se ha podido empezar con estas opciones. Prueba con otras, o avisa a tu profesor o profesora.
                <span className="mt-1 block text-xs text-[#666]">{startError}</span>
              </p>
            )}
          </div>

          <div className="mt-4 rounded-lg border border-[#ddd] bg-white p-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold">2. Observa</h2>
              <p className="tabular-nums" aria-live="off">Día <b>{started ? state.step : 0}</b></p>
            </div>
            <div className="mb-3 max-w-xs">
              <Segmented name="speed" title="Velocidad" value={speed} options={SPEEDS} onChange={changeSpeed} />
            </div>
            <AulaChart history={state?.history ?? []} series={SERIES} />
            <div role="status" className="mt-2 space-y-1">
              {state?.extinct.map(({ level, step }) => (
                <p key={level} className="rounded bg-[#fde8e8] px-3 py-2 text-sm">
                  {NAMES[level].emoji} {NAMES[level].none}: se han extinguido el día {step}.
                </p>
              ))}
              {state?.onlyPlants && !state.allDead && (
                <p className="rounded bg-[#fff6d6] px-3 py-2 text-sm font-bold">
                  Solo quedan plantas: ya no hay animales que se las coman. La simulación se ha puesto en
                  pausa. Pulsa <b>Seguir</b> para ver qué pasa o <b>Preparar otra prueba</b>.
                </p>
              )}
              {state?.allDead && (
                <p className="rounded bg-[#fde8e8] px-3 py-2 text-sm font-bold">
                  Han desaparecido todos los seres vivos. Pulsa <b>Preparar otra prueba</b>.
                </p>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="mx-auto max-w-6xl px-4 pb-10" aria-labelledby="actividades">
        <h2 id="actividades" className="mb-3 text-xl font-bold">Actividades</h2>
        <p className="mb-4 text-[#444]">
          Antes de cada prueba, escribe en tu cuaderno qué crees que pasará. Después compruébalo y
          anota lo que has visto. Deja correr cada prueba al menos 1.000 días.
        </p>
        <ol className="grid gap-4 md:grid-cols-2">
          <li className="rounded-lg border border-[#ddd] bg-white p-4">
            <h3 className="font-bold">1. Un ecosistema en equilibrio</h3>
            <p className="mt-1">Empieza con las opciones por defecto (pocos carnívoros, herbívoros y lluvia normales).</p>
            <ul className="mt-2 list-disc pl-5 text-[#333]">
              <li>¿De qué hay más: plantas, herbívoros o carnívoros? ¿Y de qué hay menos?</li>
              <li>¿Por qué crees que es así? Piensa en quién se come a quién (la cadena trófica).</li>
            </ul>
          </li>
          <li className="rounded-lg border border-[#ddd] bg-white p-4">
            <h3 className="font-bold">2. ¿Qué pasa si quitamos los carnívoros?</h3>
            <p className="mt-1">Elige <b>Carnívoros: Ninguno</b> y empieza de nuevo.</p>
            <ul className="mt-2 list-disc pl-5 text-[#333]">
              <li>¿Qué crees que pasará con los herbívoros? ¿Y con las plantas?</li>
              <li>Compara con la prueba 1. ¿Los carnívoros afectan también a las plantas, aunque no se las coman?</li>
            </ul>
          </li>
          <li className="rounded-lg border border-[#ddd] bg-white p-4">
            <h3 className="font-bold">3. Depredadores y presas</h3>
            <p className="mt-1">Vuelve a poner carnívoros y fíjate en las gráficas de herbívoros y carnívoros.</p>
            <ul className="mt-2 list-disc pl-5 text-[#333]">
              <li>Cuando los herbívoros aumentan, ¿qué les pasa a los carnívoros poco después?</li>
              <li>Y cuando hay muchos carnívoros, ¿qué les pasa a los herbívoros?</li>
            </ul>
          </li>
          <li className="rounded-lg border border-[#ddd] bg-white p-4">
            <h3 className="font-bold">4. La lluvia, un factor abiótico</h3>
            <p className="mt-1">Prueba con <b>Lluvia: Poca</b> y después con <b>Lluvia: Mucha</b>.</p>
            <ul className="mt-2 list-disc pl-5 text-[#333]">
              <li>¿Cómo cambia el número de plantas?</li>
              <li>¿Y el de herbívoros y carnívoros? ¿Por qué la lluvia les afecta, si no hacen la fotosíntesis?</li>
            </ul>
          </li>
        </ol>
        <p className="mt-6 text-sm text-[#666]">
          Cada vez que empiezas, el ecosistema es un poco distinto: los seres vivos se colocan y se
          mueven al azar. Si un resultado te sorprende, repite la prueba.
        </p>

        <details className="mt-8 rounded-lg border border-[#ddd] bg-white p-4 text-sm">
          <summary className="cursor-pointer font-bold">Para el profesorado: el escenario</summary>
          {scenario && (
            <div className="mt-3 space-y-3">
              <p>
                Escenario: <b>{scenario.name}</b>
                {scenario.source === "builtIn" && " (el que trae la página)"}
                {scenario.source === "upload" && " (cargado en este navegador; al recargar la página se vuelve a usar el de la página)"}.
              </p>
              {scenario.problem && (
                <p className="rounded bg-[#fff6d6] px-3 py-2">{scenario.problem}</p>
              )}
              <table className="border-collapse">
                <caption className="mb-1 text-left">Especies al empezar con las opciones normales (pocos carnívoros):</caption>
                <thead>
                  <tr className="text-left">
                    <th className="border-b border-[#ddd] pr-6">Especie</th>
                    <th className="border-b border-[#ddd] pr-6">Tipo, según sus genes</th>
                    <th className="border-b border-[#ddd] text-right">Al empezar</th>
                  </tr>
                </thead>
                <tbody>
                  {scenario.species.map((species, index) => (
                    <tr key={index}>
                      <td className="pr-6">{species.name}</td>
                      <td className="pr-6">{KIND_LABELS[species.kind]}</td>
                      <td className="text-right tabular-nums">{species.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>
                Las opciones de la página multiplican el escenario: herbívoros ×⅓ (pocos) o ×2,2 (muchos);
                carnívoros ×0 (ninguno) o ×3,75 (muchos); el agua total, la lluvia y la primera lluvia ×0,5
                (poca) o ×2 (mucha). Todo lo demás es del escenario.
              </p>
              <p>
                Para cambiarlo: abre <code>{SCENARIO_URL}</code> en el simulador (<i>Files → Load</i>), ajústalo,
                guárdalo (<i>Files → Save</i>) y sustituye el archivo <code>public{SCENARIO_URL}</code>. Para
                probar un archivo sin publicarlo, cárgalo aquí:
              </p>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#9a9a9a] px-3 py-2 hover:bg-[#f0f0f0]">
                Cargar un archivo .sim
                <input
                  type="file"
                  accept=".sim,.json,application/json"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void loadFile(file);
                    event.target.value = "";
                  }}
                />
              </label>
            </div>
          )}
        </details>
      </section>
    </main>
  );
}
