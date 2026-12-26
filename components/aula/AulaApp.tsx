"use client";

import { useEffect, useRef, useState } from "react";
import AulaWorld, { AulaSpeed, AulaState } from "@/simulation/aula/AulaWorld";
import {
  AULA_DEFAULT_OPTIONS, AulaCounts, AulaKind, AulaOptions, AulaSpecies, aulaSpecies, readAulaBase,
} from "@/simulation/aula/aulaScenario";
import AulaChart, { AulaSeries } from "./AulaChart";
import { AulaNav, Segmented } from "./AulaUi";
import { AulaLang, AulaLangProvider } from "./aulaLang";

/*
The /aula/ecosistema page: a food chain for secondary-school students to use on their own. Three settings,
start / pause, speed, the world, a chart per kind and a guide with activities. All its text, in
Spanish, English and Catalan, is in TEXT; /aula/ecosistema shows the Spanish one, /en/aula/ecosistema the English one and /ca/aula/ecosistema the Catalan one. The engine runs through AulaWorld, without the store of the main app.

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

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

// readable on the light chart; the world itself draws shades of the same hues
const COLORS: Record<keyof AulaCounts, string> = { plants: "#1f8a1f", herbivores: "#2348c4", carnivores: "#c42323" };
const EMOJI: Record<keyof AulaCounts, string> = { plants: "🌱", herbivores: "🐰", carnivores: "🐺" };
const KINDS: (keyof AulaCounts)[] = ["plants", "herbivores", "carnivores"];

type Choice<K extends keyof AulaOptions> = { value: AulaOptions[K]; label: string };

/** every text of the page, in each language */
const TEXT = {
  es: {
    kinds: {
      plants: "🌱 planta", herbivores: "🐰 herbívoro", carnivores: "🐺 carnívoro", other: "otro (no come ni hace la fotosíntesis)",
    } as Record<AulaKind, string>,
    names: {
      plants: { none: "No queda ninguna planta", many: "Plantas" },
      herbivores: { none: "No queda ningún herbívoro", many: "Herbívoros" },
      carnivores: { none: "No queda ningún carnívoro", many: "Carnívoros" },
    } as Record<keyof AulaCounts, { none: string; many: string }>,
    choices: {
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
    } as { [K in keyof AulaOptions]: { title: string; help: string; options: Choice<K>[] } },
    speeds: [
      { value: "slow", label: "Lenta" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Rápida" },
    ] as { value: AulaSpeed; label: string }[],
    builtInName: "escenario integrado",
    notFound: (url: string, status: number) => `no se encuentra ${url} (${status}).`,
    unusable: (name: string, why: string) => `${name} no sirve: ${why}`,
    title: "Ecosistema virtual: plantas, herbívoros y carnívoros",
    intro: (
      <>
        Cada cuadrado es un ser vivo. Las plantas crecen con el agua de la lluvia, los herbívoros
        se comen las plantas y los carnívoros se comen a los herbívoros. Elige cómo empieza el
        ecosistema, pulsa <b>Empezar</b> y observa qué pasa.
      </>
    ),
    worldSection: "El ecosistema",
    worldMap: "Mapa del ecosistema",
    preparing: "Preparando el ecosistema…",
    previewNote: <><b>Vista previa:</b> así empieza. Pulsa <b>▶ Empezar</b>.</>,
    allDeadOn: (step: number) => `Han desaparecido todos los seres vivos el día ${step}.`,
    countsNow: "Cuántos hay ahora",
    controls: "Controles y gráficas",
    prepareTitle: "1. Prepara el ecosistema",
    loading: "Cargando…",
    start: "▶ Empezar",
    again: "↺ Preparar otra prueba",
    pause: "⏸ Pausa",
    resume: "▶ Seguir",
    pending: <>Has cambiado las opciones. Pulsa <b>Preparar otra prueba</b> para probarlas.</>,
    startError: "No se ha podido empezar con estas opciones. Prueba con otras, o avisa a tu profesor o profesora.",
    observe: "2. Observa",
    day: "Día",
    speed: "Velocidad",
    extinct: (none: string, step: number) => `${none}: se han extinguido el día ${step}.`,
    onlyPlants: (
      <>
        Solo quedan plantas: ya no hay animales que se las coman. La simulación se ha puesto en
        pausa. Pulsa <b>Seguir</b> para ver qué pasa o <b>Preparar otra prueba</b>.
      </>
    ),
    allDead: <>Han desaparecido todos los seres vivos. Pulsa <b>Preparar otra prueba</b>.</>,
    chart: { label: "Gráficas del número de plantas, herbívoros y carnívoros a lo largo del tiempo", time: "Tiempo (días)" },
    activities: "Actividades",
    activitiesIntro: (
      <>
        Antes de cada prueba, escribe en tu cuaderno qué crees que pasará. Después compruébalo y
        anota lo que has visto. Deja correr cada prueba al menos 1.000 días.
      </>
    ),
    activityList: [
      {
        title: "Un ecosistema en equilibrio",
        task: <>Empieza con las opciones por defecto (pocos carnívoros, herbívoros y lluvia normales).</>,
        questions: [
          "¿De qué hay más: plantas, herbívoros o carnívoros? ¿Y de qué hay menos?",
          "¿Por qué crees que es así? Piensa en quién se come a quién (la cadena trófica).",
        ],
      },
      {
        title: "¿Qué pasa si quitamos los carnívoros?",
        task: <>Elige <b>Carnívoros: Ninguno</b> y empieza de nuevo.</>,
        questions: [
          "¿Qué crees que pasará con los herbívoros? ¿Y con las plantas?",
          "Compara con la prueba 1. ¿Los carnívoros afectan también a las plantas, aunque no se las coman?",
        ],
      },
      {
        title: "Depredadores y presas",
        task: <>Vuelve a poner carnívoros y fíjate en las gráficas de herbívoros y carnívoros.</>,
        questions: [
          "Cuando los herbívoros aumentan, ¿qué les pasa a los carnívoros poco después?",
          "Y cuando hay muchos carnívoros, ¿qué les pasa a los herbívoros?",
        ],
      },
      {
        title: "La lluvia, un factor abiótico",
        task: <>Prueba con <b>Lluvia: Poca</b> y después con <b>Lluvia: Mucha</b>.</>,
        questions: [
          "¿Cómo cambia el número de plantas?",
          "¿Y el de herbívoros y carnívoros? ¿Por qué la lluvia les afecta, si no hacen la fotosíntesis?",
        ],
      },
    ],
    chance: (
      <>
        Cada vez que empiezas, el ecosistema es un poco distinto: los seres vivos se colocan y se
        mueven al azar. Si un resultado te sorprende, repite la prueba.
      </>
    ),
    teacherSummary: "Para el profesorado: el escenario",
    scenarioLabel: "Escenario",
    builtInNote: " (el que trae la página)",
    uploadNote: " (cargado en este navegador; al recargar la página se vuelve a usar el de la página)",
    tableCaption: "Especies al empezar con las opciones normales (pocos carnívoros):",
    tableHead: ["Especie", "Tipo, según sus genes", "Al empezar"],
    multipliers: (
      <>
        Las opciones de la página multiplican el escenario: herbívoros ×⅓ (pocos) o ×2,2 (muchos);
        carnívoros ×0 (ninguno) o ×3,75 (muchos); el agua total, la lluvia y la primera lluvia ×0,5
        (poca) o ×2 (mucha). Todo lo demás es del escenario.
      </>
    ),
    howToChange: (
      <>
        Para cambiarlo: abre <code>{SCENARIO_URL}</code> en el simulador (<i>Files → Load</i>), ajústalo,
        guárdalo (<i>Files → Save</i>) y sustituye el archivo <code>public{SCENARIO_URL}</code>. Para
        probar un archivo sin publicarlo, cárgalo aquí:
      </>
    ),
    loadFile: "Cargar un archivo .sim",
  },
  en: {
    kinds: {
      plants: "🌱 plant", herbivores: "🐰 herbivore", carnivores: "🐺 carnivore", other: "other (neither eats nor photosynthesises)",
    } as Record<AulaKind, string>,
    names: {
      plants: { none: "No plants left", many: "Plants" },
      herbivores: { none: "No herbivores left", many: "Herbivores" },
      carnivores: { none: "No carnivores left", many: "Carnivores" },
    } as Record<keyof AulaCounts, { none: string; many: string }>,
    choices: {
      carnivores: {
        title: "🐺 Carnivores at the start",
        help: "They eat herbivores.",
        options: [{ value: "none", label: "None" }, { value: "few", label: "Few" }, { value: "many", label: "Many" }],
      },
      herbivores: {
        title: "🐰 Herbivores at the start",
        help: "They eat plants.",
        options: [{ value: "few", label: "Few" }, { value: "normal", label: "Normal" }, { value: "many", label: "Many" }],
      },
      rain: {
        title: "🌧️ Rain",
        help: "Plants need water to grow.",
        options: [{ value: "low", label: "Little" }, { value: "normal", label: "Normal" }, { value: "high", label: "A lot" }],
      },
    } as { [K in keyof AulaOptions]: { title: string; help: string; options: Choice<K>[] } },
    speeds: [
      { value: "slow", label: "Slow" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Fast" },
    ] as { value: AulaSpeed; label: string }[],
    builtInName: "built-in scenario",
    notFound: (url: string, status: number) => `${url} not found (${status}).`,
    unusable: (name: string, why: string) => `${name} cannot be used: ${why}`,
    title: "Virtual ecosystem: plants, herbivores and carnivores",
    intro: (
      <>
        Each square is a living thing. Plants grow with rainwater, herbivores eat the plants and
        carnivores eat the herbivores. Choose how the ecosystem starts, press <b>Start</b> and watch
        what happens.
      </>
    ),
    worldSection: "The ecosystem",
    worldMap: "Map of the ecosystem",
    preparing: "Preparing the ecosystem…",
    previewNote: <><b>Preview:</b> this is how it starts. Press <b>▶ Start</b>.</>,
    allDeadOn: (step: number) => `All living things had disappeared by day ${step}.`,
    countsNow: "How many there are now",
    controls: "Controls and charts",
    prepareTitle: "1. Set up the ecosystem",
    loading: "Loading…",
    start: "▶ Start",
    again: "↺ Set up another test",
    pause: "⏸ Pause",
    resume: "▶ Continue",
    pending: <>You have changed the options. Press <b>Set up another test</b> to try them.</>,
    startError: "It could not start with these options. Try others, or tell your teacher.",
    observe: "2. Observe",
    day: "Day",
    speed: "Speed",
    extinct: (none: string, step: number) => `${none}: they died out on day ${step}.`,
    onlyPlants: (
      <>
        Only plants are left: there are no animals to eat them any more. The simulation has been
        paused. Press <b>Continue</b> to see what happens, or <b>Set up another test</b>.
      </>
    ),
    allDead: <>All living things have disappeared. Press <b>Set up another test</b>.</>,
    chart: { label: "Charts of the number of plants, herbivores and carnivores over time", time: "Time (days)" },
    activities: "Activities",
    activitiesIntro: (
      <>
        Before each test, write in your notebook what you think will happen. Then check it and
        write down what you saw. Let each test run for at least 1,000 days.
      </>
    ),
    activityList: [
      {
        title: "An ecosystem in balance",
        task: <>Start with the default options (few carnivores, normal herbivores and rain).</>,
        questions: [
          "What is there most of: plants, herbivores or carnivores? And least of?",
          "Why do you think that is? Think about who eats whom (the food chain).",
        ],
      },
      {
        title: "What happens if we remove the carnivores?",
        task: <>Choose <b>Carnivores: None</b> and start again.</>,
        questions: [
          "What do you think will happen to the herbivores? And to the plants?",
          "Compare with test 1. Do the carnivores also affect the plants, even though they do not eat them?",
        ],
      },
      {
        title: "Predators and prey",
        task: <>Put the carnivores back and look at the herbivore and carnivore charts.</>,
        questions: [
          "When the herbivores increase, what happens to the carnivores shortly after?",
          "And when there are many carnivores, what happens to the herbivores?",
        ],
      },
      {
        title: "Rain, an abiotic factor",
        task: <>Try <b>Rain: Little</b> and then <b>Rain: A lot</b>.</>,
        questions: [
          "How does the number of plants change?",
          "And the number of herbivores and carnivores? Why does rain affect them, if they do not photosynthesise?",
        ],
      },
    ],
    chance: (
      <>
        Every time you start, the ecosystem is a little different: living things are placed and
        move at random. If a result surprises you, repeat the test.
      </>
    ),
    teacherSummary: "For teachers: the scenario",
    scenarioLabel: "Scenario",
    builtInNote: " (the one the page comes with)",
    uploadNote: " (loaded in this browser; reloading the page goes back to the page's own)",
    tableCaption: "Species at the start with the normal options (few carnivores):",
    tableHead: ["Species", "Kind, from its genes", "At the start"],
    multipliers: (
      <>
        The page options multiply the scenario: herbivores ×⅓ (few) or ×2.2 (many); carnivores ×0
        (none) or ×3.75 (many); total water, rain and the first rain ×0.5 (little) or ×2 (a lot).
        Everything else comes from the scenario.
      </>
    ),
    howToChange: (
      <>
        To change it: open <code>{SCENARIO_URL}</code> in the simulator (<i>Files → Load</i>), adjust it,
        save it (<i>Files → Save</i>) and replace the file <code>public{SCENARIO_URL}</code>. To try a
        file without publishing it, load it here:
      </>
    ),
    loadFile: "Load a .sim file",
  },
  ca: {
    kinds: {
      plants: "🌱 planta", herbivores: "🐰 herbívor", carnivores: "🐺 carnívor", other: "altre (ni menja ni fa la fotosíntesi)",
    } as Record<AulaKind, string>,
    names: {
      plants: { none: "No queda cap planta", many: "Plantes" },
      herbivores: { none: "No queda cap herbívor", many: "Herbívors" },
      carnivores: { none: "No queda cap carnívor", many: "Carnívors" },
    } as Record<keyof AulaCounts, { none: string; many: string }>,
    choices: {
      carnivores: {
        title: "🐺 Carnívors en començar",
        help: "Mengen herbívors.",
        options: [{ value: "none", label: "Cap" }, { value: "few", label: "Pocs" }, { value: "many", label: "Molts" }],
      },
      herbivores: {
        title: "🐰 Herbívors en començar",
        help: "Mengen plantes.",
        options: [{ value: "few", label: "Pocs" }, { value: "normal", label: "Normal" }, { value: "many", label: "Molts" }],
      },
      rain: {
        title: "🌧️ Pluja",
        help: "Les plantes necessiten aigua per créixer.",
        options: [{ value: "low", label: "Poca" }, { value: "normal", label: "Normal" }, { value: "high", label: "Molta" }],
      },
    } as { [K in keyof AulaOptions]: { title: string; help: string; options: Choice<K>[] } },
    speeds: [
      { value: "slow", label: "Lenta" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Ràpida" },
    ] as { value: AulaSpeed; label: string }[],
    builtInName: "escenari integrat",
    notFound: (url: string, status: number) => `no es troba ${url} (${status}).`,
    unusable: (name: string, why: string) => `${name} no serveix: ${why}`,
    title: "Ecosistema virtual: plantes, herbívors i carnívors",
    intro: (
      <>
        Cada quadrat és un ésser viu. Les plantes creixen amb l&apos;aigua de la pluja, els herbívors
        es mengen les plantes i els carnívors es mengen els herbívors. Tria com comença
        l&apos;ecosistema, prem <b>Comença</b> i observa què passa.
      </>
    ),
    worldSection: "L'ecosistema",
    worldMap: "Mapa de l'ecosistema",
    preparing: "Preparant l'ecosistema…",
    previewNote: <><b>Vista prèvia:</b> així comença. Prem <b>▶ Comença</b>.</>,
    allDeadOn: (step: number) => `Han desaparegut tots els éssers vius el dia ${step}.`,
    countsNow: "Quants n'hi ha ara",
    controls: "Controls i gràfiques",
    prepareTitle: "1. Prepara l'ecosistema",
    loading: "Carregant…",
    start: "▶ Comença",
    again: "↺ Prepara una altra prova",
    pause: "⏸ Pausa",
    resume: "▶ Continua",
    pending: <>Has canviat les opcions. Prem <b>Prepara una altra prova</b> per provar-les.</>,
    startError: "No s'ha pogut començar amb aquestes opcions. Prova'n d'altres, o avisa el teu professor o professora.",
    observe: "2. Observa",
    day: "Dia",
    speed: "Velocitat",
    extinct: (none: string, step: number) => `${none}: s'han extingit el dia ${step}.`,
    onlyPlants: (
      <>
        Només queden plantes: ja no hi ha animals que se les mengin. La simulació s&apos;ha posat en
        pausa. Prem <b>Continua</b> per veure què passa o <b>Prepara una altra prova</b>.
      </>
    ),
    allDead: <>Han desaparegut tots els éssers vius. Prem <b>Prepara una altra prova</b>.</>,
    chart: { label: "Gràfiques del nombre de plantes, herbívors i carnívors al llarg del temps", time: "Temps (dies)" },
    activities: "Activitats",
    activitiesIntro: (
      <>
        Abans de cada prova, escriu al teu quadern què creus que passarà. Després comprova-ho i
        anota el que has vist. Deixa córrer cada prova almenys 1.000 dies.
      </>
    ),
    activityList: [
      {
        title: "Un ecosistema en equilibri",
        task: <>Comença amb les opcions per defecte (pocs carnívors, herbívors i pluja normals).</>,
        questions: [
          "De què n'hi ha més: plantes, herbívors o carnívors? I de què n'hi ha menys?",
          "Per què creus que és així? Pensa en qui es menja qui (la cadena tròfica).",
        ],
      },
      {
        title: "Què passa si traiem els carnívors?",
        task: <>Tria <b>Carnívors: Cap</b> i torna a començar.</>,
        questions: [
          "Què creus que passarà amb els herbívors? I amb les plantes?",
          "Compara-ho amb la prova 1. Els carnívors també afecten les plantes, encara que no se les mengin?",
        ],
      },
      {
        title: "Depredadors i preses",
        task: <>Torna a posar carnívors i fixa&apos;t en les gràfiques d&apos;herbívors i carnívors.</>,
        questions: [
          "Quan els herbívors augmenten, què els passa als carnívors poc després?",
          "I quan hi ha molts carnívors, què els passa als herbívors?",
        ],
      },
      {
        title: "La pluja, un factor abiòtic",
        task: <>Prova amb <b>Pluja: Poca</b> i després amb <b>Pluja: Molta</b>.</>,
        questions: [
          "Com canvia el nombre de plantes?",
          "I el d'herbívors i carnívors? Per què els afecta la pluja, si no fan la fotosíntesi?",
        ],
      },
    ],
    chance: (
      <>
        Cada vegada que comences, l&apos;ecosistema és una mica diferent: els éssers vius es col·loquen i
        es mouen a l&apos;atzar. Si un resultat et sorprèn, repeteix la prova.
      </>
    ),
    teacherSummary: "Per al professorat: l'escenari",
    scenarioLabel: "Escenari",
    builtInNote: " (el que porta la pàgina)",
    uploadNote: " (carregat en aquest navegador; en recarregar la pàgina es torna a fer servir el de la pàgina)",
    tableCaption: "Espècies en començar amb les opcions normals (pocs carnívors):",
    tableHead: ["Espècie", "Tipus, segons els seus gens", "En començar"],
    multipliers: (
      <>
        Les opcions de la pàgina multipliquen l&apos;escenari: herbívors ×⅓ (pocs) o ×2,2 (molts);
        carnívors ×0 (cap) o ×3,75 (molts); l&apos;aigua total, la pluja i la primera pluja ×0,5
        (poca) o ×2 (molta). Tota la resta és de l&apos;escenari.
      </>
    ),
    howToChange: (
      <>
        Per canviar-lo: obre <code>{SCENARIO_URL}</code> al simulador (<i>Fitxers → Carrega un fitxer .sim</i>),
        ajusta&apos;l, desa&apos;l (<i>Fitxers → Desa</i>) i substitueix el fitxer <code>public{SCENARIO_URL}</code>.
        Per provar un fitxer sense publicar-lo, carrega&apos;l aquí:
      </>
    ),
    loadFile: "Carrega un fitxer .sim",
  },
};

const sameOptions = (a: AulaOptions, b: AulaOptions) =>
  a.carnivores === b.carnivores && a.herbivores === b.herbivores && a.rain === b.rain;

export default function AulaApp({ lang = "es" }: { lang?: AulaLang }) {
  const t = TEXT[lang];
  const series: AulaSeries[] = KINDS.map((key) => ({ key, label: `${EMOJI[key]} ${t.names[key].many}`, color: COLORS[key] }));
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
    const words = TEXT[lang];
    const builtIn = (problem?: string): ScenarioInfo => ({
      source: "builtIn", name: words.builtInName, species: aulaSpecies(world.getBase()), problem, id: 0,
    });
    fetch(SCENARIO_URL, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(words.notFound(SCENARIO_URL, response.status));
        return response.text();
      })
      .then((text) => {
        if (cancelled) return;
        let base;
        try {
          base = readAulaBase(text);
        } catch (error) {
          throw new Error(words.unusable(SCENARIO_URL, reason(error)));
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
  }, [lang]);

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
      setScenario((prev) => prev && { ...prev, problem: t.unusable(file.name, reason(error)) });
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
    <AulaLangProvider lang={lang}>
    <main lang={lang} className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <header className="border-b border-[#ddd] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <AulaNav current="/aula/ecosistema" />
          <h1 className="text-2xl font-bold">{t.title}</h1>
          <p className="mt-1 text-[#444]">{t.intro}</p>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label={t.worldSection}>
          {/* in one column the world leaves room for the controls below it */}
          <div className="relative mx-auto max-w-[55vh] lg:max-w-none">
            <canvas
              ref={canvasRef}
              className="aspect-square w-full rounded-lg border border-[#bbb] bg-world"
              aria-label={t.worldMap}
            />
            {!shown && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#c8c8c8]">
                <p className="max-w-xs px-4 text-center text-lg">{t.preparing}</p>
              </div>
            )}
            {shown && preview && (
              <p className="absolute left-2 top-2 rounded bg-white/90 px-3 py-1 text-sm shadow" role="status">
                {t.previewNote}
              </p>
            )}
            {/* after everything died the engine has already set up a new world: hide it */}
            {state?.allDead && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#c8c8c8]">
                <p className="max-w-xs px-4 text-center text-lg">{t.allDeadOn(state.step)}</p>
              </div>
            )}
          </div>

          <ul className="mt-3 grid grid-cols-3 gap-2 text-center" aria-label={t.countsNow}>
            {series.map(({ key, color }) => (
              <li key={key} className="rounded-lg border border-[#ddd] bg-white px-2 py-2">
                <span className="flex items-center justify-center gap-2 text-sm">
                  <span
                    className="inline-block h-3 w-3 rounded-sm border border-[#888]"
                    style={{ background: state?.colors[key] ?? color }}
                    aria-hidden
                  />
                  {EMOJI[key]} {t.names[key].many}
                </span>
                <span className="block text-2xl font-bold tabular-nums">{shown ? counts?.[key] ?? 0 : "–"}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label={t.controls}>
          <div className="rounded-lg border border-[#ddd] bg-white p-4">
            <h2 className="mb-3 text-lg font-bold">{t.prepareTitle}</h2>
            <Segmented name="carnivores" {...t.choices.carnivores} value={options.carnivores}
              onChange={(carnivores) => changeOptions({ ...options, carnivores })} />
            <Segmented name="herbivores" {...t.choices.herbivores} value={options.herbivores}
              onChange={(herbivores) => changeOptions({ ...options, herbivores })} />
            <Segmented name="rain" {...t.choices.rain} value={options.rain}
              onChange={(rain) => changeOptions({ ...options, rain })} />

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={preview ? start : () => scenario && prepare(options, scenario.id)}
                disabled={scenario === null || !shown}
                className="rounded-lg bg-[#1f8a1f] px-5 py-2 text-lg font-bold text-white hover:bg-[#176b17] disabled:opacity-50"
              >
                {scenario === null ? t.loading : preview ? t.start : t.again}
              </button>
              {started && (
                <button
                  type="button"
                  onClick={togglePause}
                  disabled={state.allDead}
                  className="rounded-lg border border-[#9a9a9a] bg-white px-5 py-2 text-lg hover:bg-[#f0f0f0] disabled:opacity-50"
                >
                  {state.running ? t.pause : t.resume}
                </button>
              )}
            </div>
            {pendingChanges && (
              <p className="mt-2 rounded bg-[#fff6d6] px-3 py-2 text-sm" role="status">
                {t.pending}
              </p>
            )}
            {startError && (
              <p className="mt-2 rounded bg-[#fde8e8] px-3 py-2 text-sm" role="alert">
                {t.startError}
                <span className="mt-1 block text-xs text-[#666]">{startError}</span>
              </p>
            )}
          </div>

          <div className="mt-4 rounded-lg border border-[#ddd] bg-white p-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold">{t.observe}</h2>
              <p className="tabular-nums" aria-live="off">{t.day} <b>{started ? state.step : 0}</b></p>
            </div>
            <div className="mb-3 max-w-xs">
              <Segmented name="speed" title={t.speed} value={speed} options={t.speeds} onChange={changeSpeed} />
            </div>
            <AulaChart history={state?.history ?? []} series={series} label={t.chart.label} timeLabel={t.chart.time} />
            <div role="status" className="mt-2 space-y-1">
              {state?.extinct.map(({ level, step }) => (
                <p key={level} className="rounded bg-[#fde8e8] px-3 py-2 text-sm">
                  {EMOJI[level]} {t.extinct(t.names[level].none, step)}
                </p>
              ))}
              {state?.onlyPlants && !state.allDead && (
                <p className="rounded bg-[#fff6d6] px-3 py-2 text-sm font-bold">
                  {t.onlyPlants}
                </p>
              )}
              {state?.allDead && (
                <p className="rounded bg-[#fde8e8] px-3 py-2 text-sm font-bold">
                  {t.allDead}
                </p>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="mx-auto max-w-6xl px-4 pb-10" aria-labelledby="actividades">
        <h2 id="actividades" className="mb-3 text-xl font-bold">{t.activities}</h2>
        <p className="mb-4 text-[#444]">{t.activitiesIntro}</p>
        <ol className="grid gap-4 md:grid-cols-2">
          {t.activityList.map((activity, index) => (
            <li key={index} className="rounded-lg border border-[#ddd] bg-white p-4">
              <h3 className="font-bold">{index + 1}. {activity.title}</h3>
              <p className="mt-1">{activity.task}</p>
              <ul className="mt-2 list-disc pl-5 text-[#333]">
                {activity.questions.map((question) => <li key={question}>{question}</li>)}
              </ul>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-[#666]">{t.chance}</p>

        <details className="mt-8 rounded-lg border border-[#ddd] bg-white p-4 text-sm">
          <summary className="cursor-pointer font-bold">{t.teacherSummary}</summary>
          {scenario && (
            <div className="mt-3 space-y-3">
              <p>
                {t.scenarioLabel}: <b>{scenario.name}</b>
                {scenario.source === "builtIn" && t.builtInNote}
                {scenario.source === "upload" && t.uploadNote}.
              </p>
              {scenario.problem && (
                <p className="rounded bg-[#fff6d6] px-3 py-2">{scenario.problem}</p>
              )}
              <table className="border-collapse">
                <caption className="mb-1 text-left">{t.tableCaption}</caption>
                <thead>
                  <tr className="text-left">
                    <th className="border-b border-[#ddd] pr-6">{t.tableHead[0]}</th>
                    <th className="border-b border-[#ddd] pr-6">{t.tableHead[1]}</th>
                    <th className="border-b border-[#ddd] text-right">{t.tableHead[2]}</th>
                  </tr>
                </thead>
                <tbody>
                  {scenario.species.map((species, index) => (
                    <tr key={index}>
                      <td className="pr-6">{species.name}</td>
                      <td className="pr-6">{t.kinds[species.kind]}</td>
                      <td className="text-right tabular-nums">{species.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>{t.multipliers}</p>
              <p>{t.howToChange}</p>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#9a9a9a] px-3 py-2 hover:bg-[#f0f0f0]">
                {t.loadFile}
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
    </AulaLangProvider>
  );
}
