"use client";

import {
  DRIFT_DEFAULT_OPTIONS, DRIFT_KINDS, DRIFT_POPULATION, DRIFT_SIZE, DRIFT_STEPS, DRIFT_ZONE_CELLS, driftColor, driftOverrides,
  DriftOptions, DriftScore, measureDrift,
} from "@/simulation/aula/driftScenario";
import { ZONE_COLOR } from "@/simulation/aula/evolutionScenarios";
import type { GenerationsState } from "@/simulation/aula/GenerationsWorld";
import EvolutionApp, { EvolutionConfig, Message } from "./EvolutionApp";
import { Activity } from "./AulaUi";
import type { AulaLang } from "./aulaLang";

/*
/aula/deriva (and /en/aula/deriva, /ca/aula/deriva), "¿Azar o selección?": genetic drift. The population starts with
four kinds of creature, a quarter each, in four colours, which never mutate. When the children come
from creatures drawn at random, the share of each colour wanders by chance and, in a small
population, one colour is soon left alone, a different one each time; in a large one the four stay.
When they come from the creatures in a safe zone, the red ones (which go west, to the zone) win every
time: selection is predictable, drift is not. See simulation/aula/driftScenario.ts and
experiments/drift-tune.ts.
*/

const MAX_GENERATIONS = 40;

const percent = (value: number) => `${Math.round(value)} %`;

type Config = EvolutionConfig<DriftOptions, DriftScore>;
type History = GenerationsState<DriftScore>["history"];

const NAMES = {
  es: { red: "rojas", blue: "azules", yellow: "amarillas", purple: "moradas" },
  en: { red: "red", blue: "blue", yellow: "yellow", purple: "purple" },
  ca: { red: "vermelles", blue: "blaves", yellow: "grogues", purple: "liles" },
};

/** the generation in which each lineage disappeared, and the one left alone, if any */
function events(history: History) {
  const lost: { key: (typeof DRIFT_KINDS)[number]["key"]; generation: number }[] = [];
  for (const kind of DRIFT_KINDS) {
    const at = history.find((point) => point[kind.key] === 0);
    if (at) lost.push({ key: kind.key, generation: at.generation });
  }
  lost.sort((a, b) => a.generation - b.generation);
  const alone = history.find((point) => point.kindsLeft === 1);
  const winner = alone ? DRIFT_KINDS.find((kind) => alone[kind.key] > 0)?.key : undefined;
  return { lost, alone: alone?.generation, winner };
}

const SHARED = {
  path: "/aula/deriva",
  defaultOptions: DRIFT_DEFAULT_OPTIONS,
  overrides: driftOverrides,
  measure: measureDrift,
  maxGenerations: MAX_GENERATIONS,
  colorOf: driftColor,
} satisfies Partial<Config>;

const legendSwatches = (names: Record<string, string>, zone: string) => (
  <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
    {DRIFT_KINDS.map((kind) => (
      <span key={kind.key} className="flex items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-sm" style={{ background: kind.color }} aria-hidden />
        {names[kind.key]}
      </span>
    ))}
    <span className="flex items-center gap-2">
      <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: ZONE_COLOR }} aria-hidden />
      {zone}
    </span>
  </p>
);

const ES: Config = {
  ...SHARED,
  title: "¿Azar o selección? La deriva genética",
  intro: (
    <>
      <p>
        La población empieza con <b>cuatro tipos de criaturas</b>, una cuarta parte de cada color. Los hijos son copias
        exactas de su madre o padre, sin mutaciones: el color pasa de generación en generación.
      </p>
      <p>
        Elige cuántas criaturas hay y quién tiene hijos: las que salen <b>por sorteo</b>, o las que llegan a la
        <b> zona segura</b>. Pulsa <b>Empezar</b> y mira qué colores quedan.
      </p>
    </>
  ),
  choices: [
    {
      key: "population",
      title: "👥 Tamaño de la población",
      options: [
        { value: "small", label: `Pequeña (${DRIFT_POPULATION.small})` },
        { value: "medium", label: `Mediana (${DRIFT_POPULATION.medium})` },
        { value: "large", label: `Grande (${DRIFT_POPULATION.large.toLocaleString("es-ES")})` },
      ],
    },
    {
      key: "selection",
      title: "🎲 Quién tiene hijos",
      help: "Al final de cada generación. Las que tienen hijos tienen dos cada una.",
      options: [{ value: "random", label: "La mitad, por sorteo" }, { value: "zone", label: "Las de la zona segura" }],
    },
  ],
  series: DRIFT_KINDS.map((kind) => ({ key: kind.key, label: NAMES.es[kind.key], color: kind.color })),
  together: "Parte de la población de cada color",
  chartLabel: "Gráfica del porcentaje de criaturas de cada color en cada generación",
  counters: (last, state) => [
    { label: "Generación", value: String(state.generation) },
    { label: "Colores que quedan", value: last ? `${last.kindsLeft} de 4` : "4 de 4" },
    { label: "El color más común", value: last ? percent(Math.max(...DRIFT_KINDS.map((kind) => last[kind.key]))) : "…" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const { lost, alone, winner } = events(state.history);
    for (const { key, generation } of lost) {
      if (generation === alone && key !== winner) continue;
      messages.push({ kind: "warning", text: <>En la generación <b>{generation}</b> han desaparecido las <b>{NAMES.es[key]}</b>. Ya no pueden volver.</> });
    }
    if (alone !== undefined && winner) {
      messages.push({
        kind: options.selection === "zone" ? "good" : "info",
        text: options.selection === "zone"
          ? <>En la generación <b>{alone}</b> solo quedan <b>{NAMES.es[winner]}</b>: son las que van hacia la zona segura.</>
          : <>En la generación <b>{alone}</b> solo quedan <b>{NAMES.es[winner]}</b>. No eran mejores: les ha tocado por azar.</>,
      });
    }
    if (state.finished) {
      messages.push({ kind: "info", text: <>La prueba ha terminado después de {MAX_GENERATIONS} generaciones. Repítela, o cambia una opción, y compara.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>No ha quedado ninguna criatura para tener hijos. Pulsa <b>Preparar otra prueba</b>.</> });
    }
    return messages;
  },
  legend: legendSwatches(NAMES.es, "Zona segura (solo si eliges «Las de la zona segura»)"),
  activities: (
    <>
      <Activity
        number={1}
        title="Un sorteo en una población pequeña"
        questions={[
          "Antes de empezar: ¿qué color crees que quedará al final? ¿Por qué?",
          "¿Cuántas generaciones han hecho falta para que quede un solo color?",
          "¿El color que ha quedado era mejor que los otros?",
        ]}
      >
        <p>Elige <b>Pequeña</b> y <b>La mitad, por sorteo</b>, y empieza.</p>
      </Activity>
      <Activity
        number={2}
        title="Otra vez lo mismo"
        questions={[
          "¿Ha ganado el mismo color que antes? ¿Ha tardado lo mismo?",
          "Juntad los resultados de toda la clase: ¿cuántas veces ha ganado cada color?",
        ]}
      >
        <p>Repite la prueba dos o tres veces con las mismas opciones. Anota el color que queda y en qué generación.</p>
      </Activity>
      <Activity
        number={3}
        title="¿Y si la población es grande?"
        questions={[
          "¿Desaparece algún color en 40 generaciones? ¿Se mueven tanto las líneas de la gráfica?",
          "¿Por qué el azar cambia más una población pequeña que una grande? Piensa en lanzar una moneda 4 veces o 1.000 veces.",
        ]}
      >
        <p>Prueba con <b>Mediana</b> y con <b>Grande</b>, siempre <b>por sorteo</b>. Compara con la línea gris.</p>
      </Activity>
      <Activity
        number={4}
        title="Azar contra selección"
        questions={[
          "¿Qué color gana ahora? ¿Gana siempre el mismo si repites la prueba?",
          "¿Cuántas generaciones tarda, comparado con el sorteo?",
          "¿En qué se diferencia la selección natural de la deriva genética?",
        ]}
      >
        <p>Elige <b>Las de la zona segura</b> y prueba con la población <b>Pequeña</b> y con la <b>Grande</b>. Mira cómo se mueve cada color.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        Mundo de {DRIFT_SIZE} × {DRIFT_SIZE} casillas, {DRIFT_STEPS} pasos por generación y {MAX_GENERATIONS} generaciones por
        prueba. Cuatro especies de partida, una cuarta parte cada una (estrategia <i>Lab Species</i>), con un solo gen que las
        mueve hacia el oeste (rojas), el este (azules), el norte (amarillas) o al azar (moradas). Sin mutaciones: los
        descendientes son copias exactas y se cuentan por su gen.
      </p>
      <p>
        <b>Por sorteo</b> (método de selección <i>Random</i>): al final de cada generación sobrevive la mitad, elegida al azar,
        y cada superviviente tiene dos hijos. Los genes no influyen en quién tiene hijos, así que el porcentaje de cada color
        cambia solo por azar. <b>Zona segura</b> (<i>Inside Reproduction Area</i>): tienen hijos las que acaban en la franja
        verde de la izquierda ({DRIFT_ZONE_CELLS} columnas).
      </p>
      <p>
        Qué esperar (8–10 pruebas de cada, con <code>experiments/drift-tune.ts</code>): con {DRIFT_POPULATION.small} criaturas
        por sorteo queda un solo color entre las generaciones 9 y 27 en 8 de cada 10 pruebas, y cada vez gana uno distinto;
        con {DRIFT_POPULATION.medium} suelen quedar 2–3 colores y uno domina; con {DRIFT_POPULATION.large.toLocaleString("es-ES")},
        los cuatro siguen al final, entre el 5 y el 40 %. Con la zona segura ganan siempre las rojas: con 20 criaturas son las
        únicas en 2–5 generaciones, y con 1.000 son el 80–90 % en 10 generaciones (alguna de otro color acaba en la zona por casualidad).
      </p>
      <p>
        Ideas clave: la deriva es un cambio de las frecuencias de los genes por azar, no por adaptación; es más fuerte cuanto
        más pequeña es la población; un alelo que se pierde no vuelve sin mutación; y explica el efecto fundador y el cuello
        de botella (por ejemplo, la baja diversidad del guepardo).
      </p>
      <p>
        Limitaciones del modelo: reproducción asexual, generaciones separadas y un tamaño de población fijo.
      </p>
    </>
  ),
};

const EN: Config = {
  ...SHARED,
  title: "Chance or selection? Genetic drift",
  intro: (
    <>
      <p>
        The population starts with <b>four kinds of creature</b>, a quarter of each colour. Children are exact copies of
        their parent, without mutations: the colour passes from generation to generation.
      </p>
      <p>
        Choose how many creatures there are and who has children: those <b>drawn at random</b>, or those that reach the
        <b> safe zone</b>. Press <b>Start</b> and watch which colours are left.
      </p>
    </>
  ),
  choices: [
    {
      key: "population",
      title: "👥 Population size",
      options: [
        { value: "small", label: `Small (${DRIFT_POPULATION.small})` },
        { value: "medium", label: `Medium (${DRIFT_POPULATION.medium})` },
        { value: "large", label: `Large (${DRIFT_POPULATION.large.toLocaleString("en-GB")})` },
      ],
    },
    {
      key: "selection",
      title: "🎲 Who has children",
      help: "At the end of each generation. Those that have children have two each.",
      options: [{ value: "random", label: "Half, drawn at random" }, { value: "zone", label: "Those in the safe zone" }],
    },
  ],
  series: DRIFT_KINDS.map((kind) => ({ key: kind.key, label: NAMES.en[kind.key], color: kind.color })),
  together: "Share of the population of each colour",
  chartLabel: "Chart of the percentage of creatures of each colour in each generation",
  counters: (last, state) => [
    { label: "Generation", value: String(state.generation) },
    { label: "Colours left", value: last ? `${last.kindsLeft} of 4` : "4 of 4" },
    { label: "Most common colour", value: last ? percent(Math.max(...DRIFT_KINDS.map((kind) => last[kind.key]))) : "…" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const { lost, alone, winner } = events(state.history);
    for (const { key, generation } of lost) {
      if (generation === alone && key !== winner) continue;
      messages.push({ kind: "warning", text: <>In generation <b>{generation}</b> the <b>{NAMES.en[key]}</b> ones disappeared. They cannot come back.</> });
    }
    if (alone !== undefined && winner) {
      messages.push({
        kind: options.selection === "zone" ? "good" : "info",
        text: options.selection === "zone"
          ? <>In generation <b>{alone}</b> only the <b>{NAMES.en[winner]}</b> ones are left: they are the ones that head for the safe zone.</>
          : <>In generation <b>{alone}</b> only the <b>{NAMES.en[winner]}</b> ones are left. They were not better: they were lucky.</>,
      });
    }
    if (state.finished) {
      messages.push({ kind: "info", text: <>The test has ended after {MAX_GENERATIONS} generations. Repeat it, or change an option, and compare.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>No creature was left to have children. Press <b>Set up another test</b>.</> });
    }
    return messages;
  },
  legend: legendSwatches(NAMES.en, "Safe zone (only with “Those in the safe zone”)"),
  activities: (
    <>
      <Activity
        number={1}
        title="A draw in a small population"
        questions={[
          "Before starting: which colour do you think will be left in the end? Why?",
          "How many generations did it take for only one colour to be left?",
          "Was the colour that was left better than the others?",
        ]}
      >
        <p>Choose <b>Small</b> and <b>Half, drawn at random</b>, and start.</p>
      </Activity>
      <Activity
        number={2}
        title="The same again"
        questions={[
          "Did the same colour win as before? Did it take as long?",
          "Put together the results of the whole class: how many times did each colour win?",
        ]}
      >
        <p>Repeat the test two or three times with the same options. Write down the colour that is left and in which generation.</p>
      </Activity>
      <Activity
        number={3}
        title="And if the population is large?"
        questions={[
          "Does any colour disappear in 40 generations? Do the lines of the chart move as much?",
          "Why does chance change a small population more than a large one? Think of tossing a coin 4 times or 1,000 times.",
        ]}
      >
        <p>Try <b>Medium</b> and <b>Large</b>, always <b>drawn at random</b>. Compare with the grey line.</p>
      </Activity>
      <Activity
        number={4}
        title="Chance against selection"
        questions={[
          "Which colour wins now? Does the same one always win if you repeat the test?",
          "How many generations does it take, compared with the draw?",
          "How is natural selection different from genetic drift?",
        ]}
      >
        <p>Choose <b>Those in the safe zone</b> and try the <b>Small</b> and the <b>Large</b> population. Watch how each colour moves.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        A world of {DRIFT_SIZE} × {DRIFT_SIZE} cells, {DRIFT_STEPS} steps per generation and {MAX_GENERATIONS} generations per
        test. Four starting species, a quarter each (<i>Lab Species</i> strategy), with a single gene that moves them west
        (red), east (blue), north (yellow) or at random (purple). No mutations: descendants are exact copies and are counted
        by their gene.
      </p>
      <p>
        <b>Drawn at random</b> (selection method <i>Random</i>): at the end of each generation half survive, chosen at random,
        and each survivor has two children. Genes do not affect who has children, so the share of each colour changes only by
        chance. <b>Safe zone</b> (<i>Inside Reproduction Area</i>): those that end in the green strip on the left
        ({DRIFT_ZONE_CELLS} columns) have children.
      </p>
      <p>
        What to expect (8–10 tests of each, with <code>experiments/drift-tune.ts</code>): with {DRIFT_POPULATION.small} creatures
        drawn at random, one colour is left between generations 9 and 27 in 8 tests out of 10, and a different one wins each
        time; with {DRIFT_POPULATION.medium}, usually 2–3 colours are left and one dominates; with{" "}
        {DRIFT_POPULATION.large.toLocaleString("en-GB")}, all four are still there at the end, between 5 and 40 %. With the safe
        zone the red ones always win: with 20 creatures they are the only ones within 2–5 generations, and with 1,000 they are
        80–90 % after 10 generations (a few of other colours end in the zone by chance).
      </p>
      <p>
        Key ideas: drift is a change in gene frequencies by chance, not by adaptation; it is stronger the smaller the
        population; an allele that is lost does not come back without mutation; and it explains the founder effect and the
        bottleneck (for example, the low diversity of the cheetah).
      </p>
      <p>
        Limitations of the model: asexual reproduction, separate generations and a fixed population size.
      </p>
    </>
  ),
};

const CA: Config = {
  ...SHARED,
  title: "Atzar o selecció? La deriva genètica",
  intro: (
    <>
      <p>
        La població comença amb <b>quatre tipus de criatures</b>, una quarta part de cada color. Els fills són còpies
        exactes de la seva mare o pare, sense mutacions: el color passa de generació en generació.
      </p>
      <p>
        Tria quantes criatures hi ha i qui té fills: les que surten <b>per sorteig</b>, o les que arriben a la
        <b> zona segura</b>. Prem <b>Comença</b> i mira quins colors queden.
      </p>
    </>
  ),
  choices: [
    {
      key: "population",
      title: "👥 Mida de la població",
      options: [
        { value: "small", label: `Petita (${DRIFT_POPULATION.small})` },
        { value: "medium", label: `Mitjana (${DRIFT_POPULATION.medium})` },
        { value: "large", label: `Gran (${DRIFT_POPULATION.large.toLocaleString("ca")})` },
      ],
    },
    {
      key: "selection",
      title: "🎲 Qui té fills",
      help: "Al final de cada generació. Les que tenen fills en tenen dos cadascuna.",
      options: [{ value: "random", label: "La meitat, per sorteig" }, { value: "zone", label: "Les de la zona segura" }],
    },
  ],
  series: DRIFT_KINDS.map((kind) => ({ key: kind.key, label: NAMES.ca[kind.key], color: kind.color })),
  together: "Part de la població de cada color",
  chartLabel: "Gràfica del percentatge de criatures de cada color a cada generació",
  counters: (last, state) => [
    { label: "Generació", value: String(state.generation) },
    { label: "Colors que queden", value: last ? `${last.kindsLeft} de 4` : "4 de 4" },
    { label: "El color més comú", value: last ? percent(Math.max(...DRIFT_KINDS.map((kind) => last[kind.key]))) : "…" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const { lost, alone, winner } = events(state.history);
    for (const { key, generation } of lost) {
      if (generation === alone && key !== winner) continue;
      messages.push({ kind: "warning", text: <>A la generació <b>{generation}</b> han desaparegut les <b>{NAMES.ca[key]}</b>. Ja no poden tornar.</> });
    }
    if (alone !== undefined && winner) {
      messages.push({
        kind: options.selection === "zone" ? "good" : "info",
        text: options.selection === "zone"
          ? <>A la generació <b>{alone}</b> només queden <b>{NAMES.ca[winner]}</b>: són les que van cap a la zona segura.</>
          : <>A la generació <b>{alone}</b> només queden <b>{NAMES.ca[winner]}</b>. No eren millors: els ha tocat per atzar.</>,
      });
    }
    if (state.finished) {
      messages.push({ kind: "info", text: <>La prova ha acabat després de {MAX_GENERATIONS} generacions. Repeteix-la, o canvia una opció, i compara.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>No ha quedat cap criatura per tenir fills. Prem <b>Prepara una altra prova</b>.</> });
    }
    return messages;
  },
  legend: legendSwatches(NAMES.ca, "Zona segura (només si tries «Les de la zona segura»)"),
  activities: (
    <>
      <Activity
        number={1}
        title="Un sorteig en una població petita"
        questions={[
          "Abans de començar: quin color creus que quedarà al final? Per què?",
          "Quantes generacions han calgut perquè quedi un sol color?",
          "El color que ha quedat era millor que els altres?",
        ]}
      >
        <p>Tria <b>Petita</b> i <b>La meitat, per sorteig</b>, i comença.</p>
      </Activity>
      <Activity
        number={2}
        title="Una altra vegada el mateix"
        questions={[
          "Ha guanyat el mateix color que abans? Ha trigat el mateix?",
          "Ajunteu els resultats de tota la classe: quantes vegades ha guanyat cada color?",
        ]}
      >
        <p>Repeteix la prova dues o tres vegades amb les mateixes opcions. Anota el color que queda i a quina generació.</p>
      </Activity>
      <Activity
        number={3}
        title="I si la població és gran?"
        questions={[
          "Desapareix algun color en 40 generacions? Es mouen tant les línies de la gràfica?",
          "Per què l'atzar canvia més una població petita que una de gran? Pensa a llançar una moneda 4 vegades o 1.000 vegades.",
        ]}
      >
        <p>Prova amb <b>Mitjana</b> i amb <b>Gran</b>, sempre <b>per sorteig</b>. Compara-ho amb la línia grisa.</p>
      </Activity>
      <Activity
        number={4}
        title="Atzar contra selecció"
        questions={[
          "Quin color guanya ara? Guanya sempre el mateix si repeteixes la prova?",
          "Quantes generacions triga, comparat amb el sorteig?",
          "En què es diferencia la selecció natural de la deriva genètica?",
        ]}
      >
        <p>Tria <b>Les de la zona segura</b> i prova amb la població <b>Petita</b> i amb la <b>Gran</b>. Mira com es mou cada color.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        Món de {DRIFT_SIZE} × {DRIFT_SIZE} caselles, {DRIFT_STEPS} passos per generació i {MAX_GENERATIONS} generacions per
        prova. Quatre espècies de partida, una quarta part cadascuna (estratègia <i>Lab Species</i>), amb un sol gen que les
        mou cap a l’oest (vermelles), l’est (blaves), el nord (grogues) o a l’atzar (liles). Sense mutacions: els
        descendents són còpies exactes i es compten pel seu gen.
      </p>
      <p>
        <b>Per sorteig</b> (mètode de selecció <i>Random</i>): al final de cada generació sobreviu la meitat, triada a l’atzar,
        i cada supervivent té dos fills. Els gens no influeixen en qui té fills, així que el percentatge de cada color
        canvia només per atzar. <b>Zona segura</b> (<i>Inside Reproduction Area</i>): tenen fills les que acaben a la franja
        verda de l’esquerra ({DRIFT_ZONE_CELLS} columnes).
      </p>
      <p>
        Què esperar (8–10 proves de cada, amb <code>experiments/drift-tune.ts</code>): amb {DRIFT_POPULATION.small} criatures
        per sorteig queda un sol color entre les generacions 9 i 27 en 8 de cada 10 proves, i cada vegada en guanya un de diferent;
        amb {DRIFT_POPULATION.medium} solen quedar 2–3 colors i un domina; amb {DRIFT_POPULATION.large.toLocaleString("ca")},
        els quatre continuen al final, entre el 5 i el 40 %. Amb la zona segura guanyen sempre les vermelles: amb 20 criatures són
        les úniques en 2–5 generacions, i amb 1.000 són el 80–90 % en 10 generacions (alguna d’un altre color acaba a la zona per
        casualitat).
      </p>
      <p>
        Idees clau: la deriva és un canvi de les freqüències dels gens per atzar, no per adaptació; és més forta com més
        petita és la població; un al·lel que es perd no torna sense mutació; i explica l’efecte fundador i el coll
        d’ampolla (per exemple, la baixa diversitat del guepard).
      </p>
      <p>
        Limitacions del model: reproducció asexual, generacions separades i una mida de població fixa.
      </p>
    </>
  ),
};

const CONFIGS: Record<AulaLang, Config> = { es: ES, en: EN, ca: CA };

export default function DriftApp({ lang = "es" }: { lang?: AulaLang }) {
  return <EvolutionApp config={CONFIGS[lang]} lang={lang} />;
}
