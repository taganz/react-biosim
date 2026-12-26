"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import AulaWorld, { AulaPoint, AulaScenario, AulaSpeed, AulaState } from "@/simulation/aula/AulaWorld";
import { AulaCounts, readAulaBase } from "@/simulation/aula/aulaScenario";
import { GROWTH_DEFAULT_OPTIONS, GrowthOptions, growthSimulationData } from "@/simulation/aula/growthScenario";
import AulaChart, { AulaSeries } from "./AulaChart";
import { Activity, AulaNav, BUTTON_PRIMARY, BUTTON_SECONDARY, Note, Panel, Segmented } from "./AulaUi";
import { AulaLang, AulaLangProvider } from "./aulaLang";

/*
/aula/poblaciones (and /en/aula/poblaciones, /ca/aula/poblaciones), "¿Cuántos caben?": population growth and carrying
capacity. The ecosystem of /aula/ecosistema without carnivores (simulation/aula/growthScenario.ts) starts from a
few plants: they grow in a J, then level off in an S at the carrying capacity K, which the rain sets.
With herbivores, which nothing eats, the herbivores overshoot what the plants can feed and crash.

The same layout as the other classroom pages. The student marks K on the chart with a click (or
types it); the previous run stays in grey to compare. Nothing the student writes is saved.

The scenario is the base of /aula/ecosistema, public/aula/escenario.sim, or the built-in one when it is missing.
*/

const SCENARIO_URL = "/aula/escenario.sim";

const COLORS: Record<keyof AulaCounts, string> = { plants: "#1f8a1f", herbivores: "#2348c4", carnivores: "#c42323" };
const EMOJI: Record<keyof AulaCounts, string> = { plants: "🌱", herbivores: "🐰", carnivores: "🐺" };

type Kind = "plants" | "herbivores";

/**
 * days of a run: with only plants, enough to reach K with little rain and few at the start (about
 * 1,300); with herbivores, for them to starve after eating every plant, which is slow
 */
const DAYS = { plants: 2000, herbivores: 3000 };

const SCENARIO: AulaScenario<GrowthOptions> = {
  simulationData: growthSimulationData, pauseWhenOnlyPlants: false, maxSteps: (options) => DAYS[options.life],
};

/** a number with a dot every three digits, as the Spanish and Catalan texts of these pages write them (1.500) */
const esNumber = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

const sameOptions = (a: GrowthOptions, b: GrowthOptions) => a.life === b.life && a.rain === b.rain && a.start === b.start;

type Choice<K extends keyof GrowthOptions> = { title: string; help: string; options: { value: GrowthOptions[K]; label: string }[] };

const TEXT = {
  es: {
    title: "¿Cuántos caben? El crecimiento de las poblaciones",
    intro: (
      <>
        <p>
          Cada cuadrado verde es una planta: crece con el agua de la lluvia y, cuando es grande, tiene
          descendencia a su lado. Los herbívoros (azules) se comen las plantas. Aquí no hay carnívoros.
        </p>
        <p>Elige cómo empieza, pulsa <b>Empezar</b> y observa cómo crece la población.</p>
      </>
    ),
    names: { plants: "Plantas", herbivores: "Herbívoros" } as Record<Kind, string>,
    none: { plants: "No queda ninguna planta", herbivores: "No queda ningún herbívoro" } as Record<Kind, string>,
    choices: {
      life: {
        title: "🌱 Quién vive",
        help: "Los herbívoros comen plantas.",
        options: [{ value: "plants", label: "Solo plantas" }, { value: "herbivores", label: "Plantas y herbívoros" }],
      },
      rain: {
        title: "🌧️ Lluvia",
        help: "Las plantas necesitan agua para crecer.",
        options: [{ value: "low", label: "Poca" }, { value: "normal", label: "Normal" }, { value: "high", label: "Mucha" }],
      },
      start: {
        title: "🔢 Cuántos al empezar",
        help: "Pocos: 20 plantas (y 4 herbívoros). Muchos: 1.500 plantas (y 150 herbívoros).",
        options: [{ value: "few", label: "Pocos" }, { value: "many", label: "Muchos" }],
      },
    } as { [K in keyof GrowthOptions]: Choice<K> },
    speeds: [
      { value: "slow", label: "Lenta" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Rápida" },
    ] as { value: AulaSpeed; label: string }[],
    world: "El mundo",
    worldMap: "Mapa del mundo con las plantas y los herbívoros",
    previewNote: <><b>Vista previa:</b> así empieza. Pulsa <b>▶ Empezar</b>.</>,
    allDeadOn: (step: number) => `Han desaparecido todos los seres vivos el día ${step}.`,
    countsNow: "Cuántos hay ahora",
    day: "Día",
    controls: "Controles y gráficas",
    prepareTitle: "1. Prepara la prueba",
    loading: "Cargando…",
    start: "▶ Empezar",
    again: "↺ Preparar otra prueba",
    pause: "⏸ Pausa",
    resume: "▶ Seguir",
    pending: <>Has cambiado las opciones. Pulsa <b>Preparar otra prueba</b> para probarlas.</>,
    startError: "No se ha podido empezar con estas opciones. Prueba con otras, o avisa a tu profesor o profesora.",
    observe: "2. Observa",
    speed: "Velocidad",
    chart: { label: "Gráficas del número de plantas y de herbívoros a lo largo del tiempo", time: "Tiempo (días)" },
    previous: "Prueba anterior",
    markTitle: "3. Marca la capacidad de carga (K)",
    markHelp: "Cuando la población deje de crecer, haz clic en la gráfica a la altura donde se queda. También puedes escribir el número.",
    markInput: (name: string) => `K de ${name.toLowerCase()}`,
    clearMark: "Borrar",
    markLabel: (value: number) => `K ≈ ${esNumber(value)}`,
    extinct: (none: string, step: number) => `${none}: se han extinguido el día ${step}.`,
    allDead: <>Han desaparecido todos los seres vivos. Pulsa <b>Preparar otra prueba</b>.</>,
    finished: (days: number) => <>La prueba ha terminado: han pasado {esNumber(days)} días. Marca K si no lo has hecho, cambia una opción y pulsa <b>Preparar otra prueba</b> para comparar.</>,
    dayOf: (day: number, days: number) => <>Día <b>{day}</b> de {esNumber(days)}</>,
    describe: (o: GrowthOptions) =>
      `${o.life === "plants" ? "solo plantas" : "plantas y herbívoros"}, lluvia ${{ low: "poca", normal: "normal", high: "mucha" }[o.rain]}, ${o.start === "few" ? "pocos" : "muchos"} al empezar`,
    activities: "Actividades",
    activitiesIntro: "Antes de cada prueba, escribe qué crees que pasará. Después compruébalo y anota lo que has visto. Lo que escribes aquí no se guarda: cópialo en tu cuaderno antes de cerrar la página. Cada prueba dura 2.000 días (3.000 con herbívoros).",
    chance: "Cada vez que empiezas, el mundo es un poco distinto: los seres vivos se colocan al azar. Si un resultado te sorprende, repite la prueba.",
    teacher: "Para el profesorado: el modelo",
    builtIn: "No se ha podido cargar el escenario de la página; se usa el integrado, que no está ajustado para esta actividad.",
  },
  en: {
    title: "How many fit? Population growth",
    intro: (
      <>
        <p>
          Each green square is a plant: it grows with rainwater and, once it is big, has offspring next
          to it. Herbivores (blue) eat the plants. There are no carnivores here.
        </p>
        <p>Choose how it starts, press <b>Start</b> and watch how the population grows.</p>
      </>
    ),
    names: { plants: "Plants", herbivores: "Herbivores" } as Record<Kind, string>,
    none: { plants: "No plants left", herbivores: "No herbivores left" } as Record<Kind, string>,
    choices: {
      life: {
        title: "🌱 Who lives",
        help: "Herbivores eat plants.",
        options: [{ value: "plants", label: "Only plants" }, { value: "herbivores", label: "Plants and herbivores" }],
      },
      rain: {
        title: "🌧️ Rain",
        help: "Plants need water to grow.",
        options: [{ value: "low", label: "Little" }, { value: "normal", label: "Normal" }, { value: "high", label: "A lot" }],
      },
      start: {
        title: "🔢 How many at the start",
        help: "Few: 20 plants (and 4 herbivores). Many: 1,500 plants (and 150 herbivores).",
        options: [{ value: "few", label: "Few" }, { value: "many", label: "Many" }],
      },
    } as { [K in keyof GrowthOptions]: Choice<K> },
    speeds: [
      { value: "slow", label: "Slow" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Fast" },
    ] as { value: AulaSpeed; label: string }[],
    world: "The world",
    worldMap: "Map of the world with the plants and the herbivores",
    previewNote: <><b>Preview:</b> this is how it starts. Press <b>▶ Start</b>.</>,
    allDeadOn: (step: number) => `All living things had disappeared by day ${step}.`,
    countsNow: "How many there are now",
    day: "Day",
    controls: "Controls and charts",
    prepareTitle: "1. Set up the test",
    loading: "Loading…",
    start: "▶ Start",
    again: "↺ Set up another test",
    pause: "⏸ Pause",
    resume: "▶ Continue",
    pending: <>You have changed the options. Press <b>Set up another test</b> to try them.</>,
    startError: "It could not start with these options. Try others, or tell your teacher.",
    observe: "2. Observe",
    speed: "Speed",
    chart: { label: "Charts of the number of plants and herbivores over time", time: "Time (days)" },
    previous: "Previous test",
    markTitle: "3. Mark the carrying capacity (K)",
    markHelp: "When the population stops growing, click the chart at the height where it stays. You can also type the number.",
    markInput: (name: string) => `K of ${name.toLowerCase()}`,
    clearMark: "Clear",
    markLabel: (value: number) => `K ≈ ${value.toLocaleString("en-GB")}`,
    extinct: (none: string, step: number) => `${none}: they died out on day ${step}.`,
    allDead: <>All living things have disappeared. Press <b>Set up another test</b>.</>,
    finished: (days: number) => <>The test is over: {days.toLocaleString("en-GB")} days have passed. Mark K if you have not, change an option and press <b>Set up another test</b> to compare.</>,
    dayOf: (day: number, days: number) => <>Day <b>{day}</b> of {days.toLocaleString("en-GB")}</>,
    describe: (o: GrowthOptions) =>
      `${o.life === "plants" ? "only plants" : "plants and herbivores"}, ${{ low: "little", normal: "normal", high: "a lot of" }[o.rain]} rain, ${o.start === "few" ? "few" : "many"} at the start`,
    activities: "Activities",
    activitiesIntro: "Before each test, write what you think will happen. Then check it and write down what you saw. What you write here is not saved: copy it into your notebook before closing the page. Each test lasts 2,000 days (3,000 with herbivores).",
    chance: "Every time you start, the world is a little different: living things are placed at random. If a result surprises you, repeat the test.",
    teacher: "For teachers: the model",
    builtIn: "The page's scenario could not be loaded; the built-in one is used, which is not tuned for this activity.",
  },
  ca: {
    title: "Quants n'hi caben? El creixement de les poblacions",
    intro: (
      <>
        <p>
          Cada quadrat verd és una planta: creix amb l’aigua de la pluja i, quan és gran, té
          descendència al costat. Els herbívors (blaus) es mengen les plantes. Aquí no hi ha carnívors.
        </p>
        <p>Tria com comença, prem <b>Comença</b> i observa com creix la població.</p>
      </>
    ),
    names: { plants: "Plantes", herbivores: "Herbívors" } as Record<Kind, string>,
    none: { plants: "No queda cap planta", herbivores: "No queda cap herbívor" } as Record<Kind, string>,
    choices: {
      life: {
        title: "🌱 Qui hi viu",
        help: "Els herbívors mengen plantes.",
        options: [{ value: "plants", label: "Només plantes" }, { value: "herbivores", label: "Plantes i herbívors" }],
      },
      rain: {
        title: "🌧️ Pluja",
        help: "Les plantes necessiten aigua per créixer.",
        options: [{ value: "low", label: "Poca" }, { value: "normal", label: "Normal" }, { value: "high", label: "Molta" }],
      },
      start: {
        title: "🔢 Quants en començar",
        help: "Pocs: 20 plantes (i 4 herbívors). Molts: 1.500 plantes (i 150 herbívors).",
        options: [{ value: "few", label: "Pocs" }, { value: "many", label: "Molts" }],
      },
    } as { [K in keyof GrowthOptions]: Choice<K> },
    speeds: [
      { value: "slow", label: "Lenta" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Ràpida" },
    ] as { value: AulaSpeed; label: string }[],
    world: "El món",
    worldMap: "Mapa del món amb les plantes i els herbívors",
    previewNote: <><b>Vista prèvia:</b> així comença. Prem <b>▶ Comença</b>.</>,
    allDeadOn: (step: number) => `Han desaparegut tots els éssers vius el dia ${step}.`,
    countsNow: "Quants n'hi ha ara",
    day: "Dia",
    controls: "Controls i gràfiques",
    prepareTitle: "1. Prepara la prova",
    loading: "Carregant…",
    start: "▶ Comença",
    again: "↺ Prepara una altra prova",
    pause: "⏸ Pausa",
    resume: "▶ Continua",
    pending: <>Has canviat les opcions. Prem <b>Prepara una altra prova</b> per provar-les.</>,
    startError: "No s'ha pogut començar amb aquestes opcions. Prova'n d'altres, o avisa el teu professor o professora.",
    observe: "2. Observa",
    speed: "Velocitat",
    chart: { label: "Gràfiques del nombre de plantes i d'herbívors al llarg del temps", time: "Temps (dies)" },
    previous: "Prova anterior",
    markTitle: "3. Marca la capacitat de càrrega (K)",
    markHelp: "Quan la població deixi de créixer, fes clic a la gràfica a l'altura on es queda. També pots escriure el número.",
    markInput: (name: string) => `K de ${name.toLowerCase()}`,
    clearMark: "Esborra",
    markLabel: (value: number) => `K ≈ ${esNumber(value)}`,
    extinct: (none: string, step: number) => `${none}: s'han extingit el dia ${step}.`,
    allDead: <>Han desaparegut tots els éssers vius. Prem <b>Prepara una altra prova</b>.</>,
    finished: (days: number) => <>La prova ha acabat: han passat {esNumber(days)} dies. Marca K si no ho has fet, canvia una opció i prem <b>Prepara una altra prova</b> per comparar.</>,
    dayOf: (day: number, days: number) => <>Dia <b>{day}</b> de {esNumber(days)}</>,
    describe: (o: GrowthOptions) =>
      `${o.life === "plants" ? "només plantes" : "plantes i herbívors"}, pluja ${{ low: "poca", normal: "normal", high: "molta" }[o.rain]}, ${o.start === "few" ? "pocs" : "molts"} en començar`,
    activities: "Activitats",
    activitiesIntro: "Abans de cada prova, escriu què creus que passarà. Després comprova-ho i anota el que has vist. El que escrius aquí no es desa: copia-ho al teu quadern abans de tancar la pàgina. Cada prova dura 2.000 dies (3.000 amb herbívors).",
    chance: "Cada vegada que comences, el món és una mica diferent: els éssers vius es col·loquen a l'atzar. Si un resultat et sorprèn, repeteix la prova.",
    teacher: "Per al professorat: el model",
    builtIn: "No s'ha pogut carregar l'escenari de la pàgina; es fa servir l'integrat, que no està ajustat per a aquesta activitat.",
  },
};

const ACTIVITIES: Record<AulaLang, ReactNode> = {
  es: (
    <>
      <Activity
        number={1}
        title="¿Crece sin parar?"
        questions={[
          "Al principio, ¿la población crece siempre igual de deprisa, o cada vez más deprisa? ¿Por qué?",
          "¿Qué pasa después? Dibuja la curva en tu cuaderno. ¿A qué letra se parece?",
        ]}
      >
        <p>Elige <b>Solo plantas</b>, lluvia <b>Normal</b> y <b>Pocos</b> al empezar.</p>
      </Activity>
      <Activity
        number={2}
        title="La capacidad de carga"
        questions={[
          "¿Cuántas plantas caben en este mundo (K)?",
          "Quedan casillas vacías: ¿qué recurso se ha acabado? Pista: los seres vivos están hechos sobre todo de agua.",
        ]}
      >
        <p>Cuando las plantas dejen de aumentar, marca K en la gráfica.</p>
      </Activity>
      <Activity
        number={3}
        title="La lluvia, un factor limitante"
        questions={[
          "Haz una tabla con la lluvia y la K de cada prueba. ¿Cómo cambia K con la lluvia?",
          "¿Cambia también lo deprisa que crecen al principio?",
        ]}
      >
        <p>Repite la prueba con lluvia <b>Poca</b> y con lluvia <b>Mucha</b>, y marca K en cada una.</p>
      </Activity>
      <Activity
        number={4}
        title="¿Importa cuántas hay al empezar?"
        questions={[
          "¿Las plantas llegan a la misma K que empezando con pocas? Compara con la prueba anterior, en gris.",
          "Entonces, ¿de qué depende la capacidad de carga: de la población o del ambiente?",
        ]}
      >
        <p>Con lluvia <b>Normal</b>, prueba <b>Muchos</b> al empezar.</p>
      </Activity>
      <Activity
        number={5}
        title="Cuando una población se pasa"
        questions={[
          "¿Los herbívoros se quedan en una K, como las plantas? ¿Qué les pasa a las plantas?",
          "¿Por qué desaparecen al final los herbívoros, si al principio había muchas plantas?",
          "Busca qué les pasó a los renos de la isla de St. Matthew (Alaska) entre 1944 y 1966. ¿Se parece?",
        ]}
      >
        <p>Elige <b>Plantas y herbívoros</b>, lluvia <b>Normal</b> y <b>Pocos</b> al empezar.</p>
      </Activity>
    </>
  ),
  en: (
    <>
      <Activity
        number={1}
        title="Does it grow for ever?"
        questions={[
          "At first, does the population always grow at the same speed, or faster and faster? Why?",
          "What happens next? Draw the curve in your notebook. What letter does it look like?",
        ]}
      >
        <p>Choose <b>Only plants</b>, <b>Normal</b> rain and <b>Few</b> at the start.</p>
      </Activity>
      <Activity
        number={2}
        title="The carrying capacity"
        questions={[
          "How many plants fit in this world (K)?",
          "There are empty cells left: what resource has run out? Hint: living things are made mostly of water.",
        ]}
      >
        <p>When the plants stop increasing, mark K on the chart.</p>
      </Activity>
      <Activity
        number={3}
        title="Rain, a limiting factor"
        questions={[
          "Make a table with the rain and the K of each test. How does K change with the rain?",
          "Does the speed at which they grow at first change too?",
        ]}
      >
        <p>Repeat the test with <b>Little</b> rain and with <b>A lot</b> of rain, and mark K in each one.</p>
      </Activity>
      <Activity
        number={4}
        title="Does the number at the start matter?"
        questions={[
          "Do the plants reach the same K as when starting with few? Compare with the previous test, in grey.",
          "So what does the carrying capacity depend on: the population or the environment?",
        ]}
      >
        <p>With <b>Normal</b> rain, try <b>Many</b> at the start.</p>
      </Activity>
      <Activity
        number={5}
        title="When a population overshoots"
        questions={[
          "Do the herbivores settle at a K, like the plants? What happens to the plants?",
          "Why do the herbivores disappear in the end, if there were many plants at first?",
          "Look up what happened to the reindeer of St. Matthew Island (Alaska) between 1944 and 1966. Is it similar?",
        ]}
      >
        <p>Choose <b>Plants and herbivores</b>, <b>Normal</b> rain and <b>Few</b> at the start.</p>
      </Activity>
    </>
  ),
  ca: (
    <>
      <Activity
        number={1}
        title="Creix sense parar?"
        questions={[
          "Al principi, la població creix sempre igual de de pressa, o cada vegada més de pressa? Per què?",
          "Què passa després? Dibuixa la corba al teu quadern. A quina lletra s'assembla?",
        ]}
      >
        <p>Tria <b>Només plantes</b>, pluja <b>Normal</b> i <b>Pocs</b> en començar.</p>
      </Activity>
      <Activity
        number={2}
        title="La capacitat de càrrega"
        questions={[
          "Quantes plantes caben en aquest món (K)?",
          "Queden caselles buides: quin recurs s'ha acabat? Pista: els éssers vius estan fets sobretot d'aigua.",
        ]}
      >
        <p>Quan les plantes deixin d’augmentar, marca K a la gràfica.</p>
      </Activity>
      <Activity
        number={3}
        title="La pluja, un factor limitant"
        questions={[
          "Fes una taula amb la pluja i la K de cada prova. Com canvia K amb la pluja?",
          "Canvia també la rapidesa amb què creixen al principi?",
        ]}
      >
        <p>Repeteix la prova amb pluja <b>Poca</b> i amb pluja <b>Molta</b>, i marca K a cadascuna.</p>
      </Activity>
      <Activity
        number={4}
        title="Importa quantes n'hi ha en començar?"
        questions={[
          "Les plantes arriben a la mateixa K que començant amb poques? Compara-ho amb la prova anterior, en gris.",
          "Aleshores, de què depèn la capacitat de càrrega: de la població o de l'ambient?",
        ]}
      >
        <p>Amb pluja <b>Normal</b>, prova <b>Molts</b> en començar.</p>
      </Activity>
      <Activity
        number={5}
        title="Quan una població es passa"
        questions={[
          "Els herbívors es queden en una K, com les plantes? Què els passa a les plantes?",
          "Per què desapareixen al final els herbívors, si al principi hi havia moltes plantes?",
          "Busca què els va passar als rens de l'illa de St. Matthew (Alaska) entre 1944 i 1966. S'hi assembla?",
        ]}
      >
        <p>Tria <b>Plantes i herbívors</b>, pluja <b>Normal</b> i <b>Pocs</b> en començar.</p>
      </Activity>
    </>
  ),
};

const TEACHER: Record<AulaLang, ReactNode> = {
  es: (
    <>
      <p>
        Es el ecosistema de <code>/aula/ecosistema</code> sin carnívoros. En el simulador los seres vivos están
        hechos de agua, y el agua total del mundo no cambia: la lluvia solo devuelve a las casillas el
        agua que se evapora o que sueltan los seres vivos al gastar y al morir. Por eso la población de
        plantas deja de crecer cuando casi toda el agua está dentro de las plantas, aunque queden casillas
        libres: K es, más o menos, el agua del mundo dividida por el agua que tiene cada planta.
      </p>
      <p>
        La opción de lluvia cambia el agua total del mundo (y la lluvia de cada día) en la misma
        proporción. Valores de K medidos con 100×100 casillas, solo plantas: lluvia poca ≈ 3.000–3.500,
        normal ≈ 5.000–5.700, mucha ≈ 6.000–7.000. Con <i>Pocos</i> al empezar, la población llega a K
        hacia el día 1.300 con poca lluvia, el 700 con lluvia normal y el 500 con mucha. Con <i>Muchos</i>
        sobrepasa un poco K al principio y baja hacia el día 1.000, cuando mueren de viejas las primeras
        plantas (viven 1.000 días).
      </p>
      <p>
        Sin depredadores, los herbívoros siempre rebasan lo que las plantas pueden alimentar: se comen
        todas las plantas y después mueren de hambre. Con poca lluvia y pocos al empezar suelen morir
        antes de que haya plantas suficientes para ellos. En <code>/aula/ecosistema</code> se puede ver cómo los
        carnívoros evitan ese final.
      </p>
      <p>
        Ficha para el profesorado: <code>docs/user/aula-poblaciones-ficha-docente.md</code>. El
        escenario se cambia con el de <code>/aula/ecosistema</code> (<code>public/aula/escenario.sim</code>); si lo
        cambias, comprueba esta página también.
      </p>
    </>
  ),
  en: (
    <>
      <p>
        It is the ecosystem of <code>/aula/ecosistema</code> without carnivores. In the simulator living things are
        made of water, and the total water of the world does not change: rain only gives the cells back
        the water that evaporates or that living things release as they spend it and when they die. So
        the plant population stops growing when nearly all the water is inside plants, even with free
        cells left: K is roughly the water of the world divided by the water in a plant.
      </p>
      <p>
        The rain option changes the total water of the world (and each day&apos;s rain) in the same
        proportion. K measured with 100×100 cells, only plants: little rain ≈ 3,000–3,500, normal ≈
        5,000–5,700, a lot ≈ 6,000–7,000. With <i>Few</i> at the start the population reaches K around
        day 1,300 with little rain, 700 with normal rain and 500 with a lot. With <i>Many</i> it
        overshoots K a little at first and comes down around day 1,000, when the first plants die of
        old age (they live 1,000 days).
      </p>
      <p>
        Without predators, herbivores always overshoot what the plants can feed: they eat every plant and
        then starve. With little rain and few at the start they usually die before there are enough
        plants for them. On <code>/aula/ecosistema</code> you can see how the carnivores prevent that ending.
      </p>
      <p>
        Teacher sheet (in Spanish): <code>docs/user/aula-poblaciones-ficha-docente.md</code>. The scenario
        is the one of <code>/aula/ecosistema</code> (<code>public/aula/escenario.sim</code>); if you change it, check
        this page too.
      </p>
    </>
  ),
  ca: (
    <>
      <p>
        És l’ecosistema de <code>/aula/ecosistema</code> sense carnívors. Al simulador els éssers vius estan
        fets d’aigua, i l’aigua total del món no canvia: la pluja només torna a les caselles
        l’aigua que s’evapora o que deixen anar els éssers vius en gastar i en morir. Per això la població de
        plantes deixa de créixer quan gairebé tota l’aigua és dins de les plantes, encara que quedin caselles
        lliures: K és, més o menys, l’aigua del món dividida per l’aigua que té cada planta.
      </p>
      <p>
        L’opció de pluja canvia l’aigua total del món (i la pluja de cada dia) en la mateixa
        proporció. Valors de K mesurats amb 100×100 caselles, només plantes: pluja poca ≈ 3.000–3.500,
        normal ≈ 5.000–5.700, molta ≈ 6.000–7.000. Amb <i>Pocs</i> en començar, la població arriba a K
        cap al dia 1.300 amb poca pluja, el 700 amb pluja normal i el 500 amb molta. Amb <i>Molts</i>
        sobrepassa una mica K al principi i baixa cap al dia 1.000, quan moren de velles les primeres
        plantes (viuen 1.000 dies).
      </p>
      <p>
        Sense depredadors, els herbívors sempre sobrepassen el que les plantes poden alimentar: es mengen
        totes les plantes i després moren de gana. Amb poca pluja i pocs en començar solen morir
        abans que hi hagi prou plantes per a ells. A <code>/aula/ecosistema</code> es pot veure com els
        carnívors eviten aquest final.
      </p>
      <p>
        Fitxa per al professorat (en castellà): <code>docs/user/aula-poblaciones-ficha-docente.md</code>.
        L’escenari es canvia amb el de <code>/aula/ecosistema</code> (<code>public/aula/escenario.sim</code>); si el
        canvies, comprova també aquesta pàgina.
      </p>
    </>
  ),
};

export default function GrowthApp({ lang = "es" }: { lang?: AulaLang }) {
  const t = TEXT[lang];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<AulaWorld<GrowthOptions> | null>(null);
  const [state, setState] = useState<AulaState | null>(null);
  const [options, setOptions] = useState<GrowthOptions>(GROWTH_DEFAULT_OPTIONS);
  // the options of the world on screen, a preview or a run; null until the first preview
  const [runOptions, setRunOptions] = useState<GrowthOptions | null>(null);
  // the run before it, in grey on the chart
  const [previous, setPrevious] = useState<{ history: readonly AulaPoint[]; options: GrowthOptions } | null>(null);
  const [speed, setSpeed] = useState<AulaSpeed>("normal");
  const [ready, setReady] = useState(false);
  const [builtIn, setBuiltIn] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  // K as the student marked it in this run
  const [marks, setMarks] = useState<Partial<Record<Kind, number>>>({});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const world = new AulaWorld<GrowthOptions>(canvas, SCENARIO);
    worldRef.current = world;
    const unsubscribe = world.subscribe(setState);
    const observer = new ResizeObserver(() => world.redraw());
    observer.observe(canvas);

    // the scenario of /aula/ecosistema; without it the built-in one, which the world starts with
    let cancelled = false;
    const show = () => {
      try {
        world.preview(GROWTH_DEFAULT_OPTIONS);
        setRunOptions(GROWTH_DEFAULT_OPTIONS);
      } catch (error) {
        setStartError(reason(error));
      }
      setReady(true);
    };
    fetch(SCENARIO_URL, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error(`${SCENARIO_URL}: ${response.status}`);
        return response.text();
      })
      .then((text) => {
        if (cancelled) return;
        world.setBase(readAulaBase(text));
        show();
      })
      .catch((error) => {
        if (cancelled) return;
        console.warn("aula:", reason(error));
        setBuiltIn(true);
        show();
      });

    return () => {
      cancelled = true;
      observer.disconnect();
      unsubscribe();
      world.destroy();
      worldRef.current = null;
    };
  }, []);

  // how a run with these options starts, paused; a run that had days goes to grey on the chart
  const prepare = (next: GrowthOptions) => {
    const world = worldRef.current;
    if (!world) return;
    const current = world.getState();
    try {
      world.preview(next);
    } catch (error) {
      setStartError(reason(error));
      return;
    }
    if (runOptions && current.history.length > 1) setPrevious({ history: current.history, options: runOptions });
    setStartError(null);
    setRunOptions(next);
    setMarks({});
  };

  // while the world is a preview it follows the options; during a run they wait for the next one
  const changeOptions = (next: GrowthOptions) => {
    setOptions(next);
    if (ready && worldRef.current?.getState().preview) prepare(next);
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
  };

  const changeSpeed = (value: AulaSpeed) => {
    setSpeed(value);
    worldRef.current?.setSpeed(value);
  };

  const preview = state === null || state.preview;
  const started = runOptions !== null && state !== null && !state.preview;
  const shown = ready && runOptions !== null && state !== null;
  const pendingChanges = !preview && runOptions !== null && !sameOptions(options, runOptions);
  const kinds: Kind[] = runOptions?.life === "herbivores" || previous?.options.life === "herbivores"
    ? ["plants", "herbivores"] : ["plants"];
  const markable: Kind[] = runOptions?.life === "herbivores" ? ["plants", "herbivores"] : ["plants"];
  const series: AulaSeries[] = kinds.map((key) => ({ key, label: `${EMOJI[key]} ${t.names[key]}`, color: COLORS[key] }));
  const counts = state?.counts;
  const days = DAYS[(runOptions ?? options).life];
  const setMark = (key: keyof AulaCounts, value: number | undefined) => {
    if (key !== "plants" && key !== "herbivores") return;
    setMarks((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <AulaLangProvider lang={lang}>
    <main lang={lang} className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <header className="border-b border-[#ddd] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <AulaNav current="/aula/poblaciones" />
          <h1 className="text-2xl font-bold">{t.title}</h1>
          <div className="mt-1 space-y-1 text-[#444]">{t.intro}</div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label={t.world}>
          <div className="relative mx-auto max-w-[55vh] lg:max-w-none">
            <canvas
              ref={canvasRef}
              className="aspect-square w-full rounded-lg border border-[#bbb] bg-world"
              aria-label={t.worldMap}
            />
            {!shown && (
              <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[#c8c8c8]">
                <p className="max-w-xs px-4 text-center text-lg">{t.loading}</p>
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
            {(["plants", "herbivores"] as Kind[]).map((key) => (
              <li key={key} className="rounded-lg border border-[#ddd] bg-white px-2 py-2">
                <span className="flex items-center justify-center gap-2 text-sm">
                  <span
                    className="inline-block h-3 w-3 rounded-sm border border-[#888]"
                    style={{ background: state?.colors[key] ?? COLORS[key] }}
                    aria-hidden
                  />
                  {EMOJI[key]} {t.names[key]}
                </span>
                <span className="block text-2xl font-bold tabular-nums">{shown ? counts?.[key] ?? 0 : "–"}</span>
              </li>
            ))}
            <li className="rounded-lg border border-[#ddd] bg-white px-2 py-2">
              <span className="block text-sm">{t.day}</span>
              <span className="block text-2xl font-bold tabular-nums">{started ? state.step : 0}</span>
            </li>
          </ul>
          {builtIn && <div className="mt-3"><Note kind="warning">{t.builtIn}</Note></div>}
        </section>

        <section aria-label={t.controls}>
          <Panel title={t.prepareTitle}>
            <Segmented name="life" {...t.choices.life} value={options.life}
              onChange={(life) => changeOptions({ ...options, life })} />
            <Segmented name="rain" {...t.choices.rain} value={options.rain}
              onChange={(rain) => changeOptions({ ...options, rain })} />
            <Segmented name="start" {...t.choices.start} value={options.start}
              onChange={(start) => changeOptions({ ...options, start })} />
            <div className="flex flex-wrap items-center gap-3">
              {preview ? (
                <button type="button" onClick={start} disabled={!shown} className={BUTTON_PRIMARY}>
                  {shown ? t.start : t.loading}
                </button>
              ) : (
                <button type="button" onClick={() => prepare(options)} className={BUTTON_PRIMARY}>
                  {t.again}
                </button>
              )}
              {started && (
                <button type="button" onClick={togglePause} disabled={state.allDead || state.finished} className={BUTTON_SECONDARY}>
                  {state.running ? t.pause : t.resume}
                </button>
              )}
            </div>
            <div className="mt-2 space-y-2">
              {pendingChanges && <Note kind="warning">{t.pending}</Note>}
              {startError && (
                <p className="rounded bg-[#fde8e8] px-3 py-2 text-sm" role="alert">
                  {t.startError}
                  <span className="mt-1 block text-xs text-[#666]">{startError}</span>
                </p>
              )}
            </div>
          </Panel>

          <Panel title={t.observe} aside={<p className="tabular-nums">{t.dayOf(started ? state.step : 0, days)}</p>}>
            <div className="mb-3 max-w-xs">
              <Segmented name="speed" title={t.speed} value={speed} options={t.speeds} onChange={changeSpeed} />
            </div>
            <AulaChart
              history={state?.history ?? []}
              previous={previous?.history ?? null}
              series={series}
              label={t.chart.label}
              timeLabel={t.chart.time}
              marks={marks}
              onMark={started ? (key, value) => markable.includes(key as Kind) && setMark(key, value) : undefined}
              markLabel={t.markLabel}
              rowHeight={kinds.length === 1 ? 200 : 130}
              maxTime={Math.max(days, previous ? DAYS[previous.options.life] : 0)}
            />
            {previous && (
              <p className="mt-1 flex items-center gap-2 text-sm text-[#555]">
                <svg width="28" height="8" aria-hidden><line x1="0" y1="4" x2="28" y2="4" stroke="#a8a8a8" strokeWidth="2" strokeDasharray="5 3" /></svg>
                {t.previous}: {t.describe(previous.options)}
              </p>
            )}
            <div role="status" className="mt-2 space-y-1">
              {state?.extinct.map(({ level, step }) => (
                level === "plants" || level === "herbivores"
                  ? <Note key={level} kind="bad">{EMOJI[level]} {t.extinct(t.none[level], step)}</Note>
                  : null
              ))}
              {state?.allDead && <Note kind="bad"><b>{t.allDead}</b></Note>}
              {state?.finished && !state.allDead && <Note kind="info">{t.finished(days)}</Note>}
            </div>
          </Panel>

          <Panel title={t.markTitle}>
            <p className="mb-3 text-sm text-[#444]">{t.markHelp}</p>
            <div className="flex flex-wrap gap-4">
              {markable.map((key) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <span className="font-bold" style={{ color: COLORS[key] }}>{t.markInput(t.names[key])}</span>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    inputMode="numeric"
                    disabled={!started}
                    value={marks[key] ?? ""}
                    onChange={(event) => setMark(key, event.target.value === "" ? undefined : Math.max(0, Number(event.target.value)))}
                    className="w-28 rounded border border-[#9a9a9a] px-2 py-1 text-base tabular-nums disabled:opacity-50"
                  />
                  {marks[key] !== undefined && (
                    <button type="button" onClick={() => setMark(key, undefined)} className="text-[#2348c4] underline hover:no-underline">
                      {t.clearMark}
                    </button>
                  )}
                </label>
              ))}
            </div>
          </Panel>
        </section>
      </div>

      <section className="mx-auto max-w-6xl px-4 pb-10" aria-labelledby="actividades">
        <h2 id="actividades" className="mb-3 text-xl font-bold">{t.activities}</h2>
        <p className="mb-4 text-[#444]">{t.activitiesIntro}</p>
        <ol className="grid gap-4 md:grid-cols-2">{ACTIVITIES[lang]}</ol>
        <p className="mt-6 text-sm text-[#666]">{t.chance}</p>

        <details className="mt-8 rounded-lg border border-[#ddd] bg-white p-4 text-sm">
          <summary className="cursor-pointer font-bold">{t.teacher}</summary>
          <div className="mt-3 space-y-3">{TEACHER[lang]}</div>
        </details>
      </section>
    </main>
    </AulaLangProvider>
  );
}
