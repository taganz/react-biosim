"use client";

import {
  COMPETITION_DEFAULT_OPTIONS, COMPETITION_KINDS, COMPETITION_TUNING, competitionColor, competitionOverrides,
  CompetitionKind, CompetitionOptions, CompetitionScore, measureCompetition,
} from "@/simulation/aula/competitionScenario";
import { ZONE_COLOR } from "@/simulation/aula/evolutionScenarios";
import type { GenerationsState } from "@/simulation/aula/GenerationsWorld";
import EvolutionApp, { EvolutionConfig, Message } from "./EvolutionApp";
import { Activity } from "./AulaUi";
import type { AulaLang } from "./aulaLang";

/*
/aula/competencia (and /en/aula/competencia, /ca/aula/competencia), "¿Pueden vivir juntas?": competition between two
species for food. Blue and orange creatures, half each, which never mutate; those on food at the end
of a generation have children, and the food has room for fewer than there are. With the same food and
faster blue ones, the orange ones disappear (competitive exclusion); with different food both stay
(niches). See simulation/aula/competitionScenario.ts and experiments/competition-tune.ts.
*/

const MAX_GENERATIONS = 40;

const percent = (value: number) => `${Math.round(value)} %`;

type Config = EvolutionConfig<CompetitionOptions, CompetitionScore>;
type History = GenerationsState<CompetitionScore>["history"];

const NAMES = {
  es: { blue: "azules", orange: "naranjas" },
  en: { blue: "blue", orange: "orange" },
  ca: { blue: "blaves", orange: "taronja" },
};

/** the generation in which a species disappeared, and which one */
function lostSpecies(history: History): { key: CompetitionKind; generation: number } | undefined {
  for (const point of history) {
    const kind = COMPETITION_KINDS.find((k) => point[k.key] === 0);
    if (kind) return { key: kind.key, generation: point.generation };
  }
  return undefined;
}

const t = COMPETITION_TUNING;
const FOOD_ROOM = t.foodCells * t.size;

const SHARED = {
  path: "/aula/competencia",
  defaultOptions: COMPETITION_DEFAULT_OPTIONS,
  overrides: competitionOverrides,
  measure: measureCompetition,
  maxGenerations: MAX_GENERATIONS,
  colorOf: competitionColor,
} satisfies Partial<Config>;

const legendSwatches = (names: Record<string, string>, food: string) => (
  <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
    {COMPETITION_KINDS.map((kind) => (
      <span key={kind.key} className="flex items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-sm" style={{ background: kind.color }} aria-hidden />
        {names[kind.key]}
      </span>
    ))}
    <span className="flex items-center gap-2">
      <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: ZONE_COLOR }} aria-hidden />
      {food}
    </span>
  </p>
);

const ES: Config = {
  ...SHARED,
  title: "¿Pueden vivir juntas? La competencia",
  intro: (
    <>
      <p>
        Dos especies, las <b>azules</b> y las <b>naranjas</b>, viven en el mismo mundo: empiezan siendo la mitad cada una. Al
        final de cada generación, solo las que están sobre la <b>comida</b> (verde) tienen hijos. En cada casilla cabe una
        sola criatura, y en la comida <b>no caben todas</b>.
      </p>
      <p>
        Elige si comen lo mismo o cosas distintas, y quién es más rápida. Pulsa <b>Empezar</b> y mira si pueden vivir juntas.
      </p>
    </>
  ),
  choices: [
    {
      key: "food",
      title: "🍃 Qué comen",
      help: "Con la misma comida, las dos van a la franja de la izquierda. Con comidas distintas, las azules van a la izquierda y las naranjas a la derecha.",
      options: [{ value: "same", label: "Lo mismo" }, { value: "different", label: "Cosas distintas" }],
    },
    {
      key: "speed",
      title: "🏃 Quién es más rápida",
      options: [{ value: "blue", label: "Las azules" }, { value: "equal", label: "Ninguna: igual de rápidas" }],
    },
  ],
  series: COMPETITION_KINDS.map((kind) => ({ key: kind.key, label: NAMES.es[kind.key], color: kind.color })),
  together: "Parte de la población de cada especie",
  chartLabel: "Gráfica del porcentaje de azules y de naranjas en cada generación",
  counters: (last, state) => [
    { label: "Generación", value: String(state.generation) },
    { label: "Azules", value: last ? percent(last.blue) : "50 %" },
    { label: "Naranjas", value: last ? percent(last.orange) : "50 %" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const lost = lostSpecies(state.history);
    if (lost) {
      messages.push({
        kind: "warning",
        text: options.food === "same" && options.speed === "blue"
          ? <>En la generación <b>{lost.generation}</b> han desaparecido las <b>{NAMES.es[lost.key]}</b>: las azules llegaban antes a la comida y se la han quitado.</>
          : <>En la generación <b>{lost.generation}</b> han desaparecido las <b>{NAMES.es[lost.key]}</b>.</>,
      });
    }
    if (state.finished) {
      if (!lost && options.food === "different") {
        messages.push({ kind: "good", text: <>Después de {MAX_GENERATIONS} generaciones siguen las dos especies: cada una tiene su comida.</> });
      } else if (!lost && options.speed === "equal") {
        messages.push({ kind: "info", text: <>Siguen las dos, pero las líneas suben y bajan por azar: ninguna es mejor que la otra. ¿Qué pasaría con muchas más generaciones?</> });
      }
      messages.push({ kind: "info", text: <>La prueba ha terminado después de {MAX_GENERATIONS} generaciones. Cambia una opción y compara con la línea gris.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>No ha quedado ninguna criatura para tener hijos. Pulsa <b>Preparar otra prueba</b>.</> });
    }
    return messages;
  },
  legend: legendSwatches(NAMES.es, "Comida"),
  activities: (
    <>
      <Activity
        number={1}
        title="La misma comida"
        questions={[
          "Antes de empezar: ¿qué crees que pasará con cada especie?",
          "¿Qué especie llega antes a la comida? ¿Qué les pasa a las otras?",
          "¿En qué generación desaparecen las naranjas?",
        ]}
      >
        <p>Elige <b>Lo mismo</b> y <b>Las azules</b>, y empieza.</p>
      </Activity>
      <Activity
        number={2}
        title="Comidas distintas"
        questions={[
          "¿Desaparece alguna especie ahora? ¿Por qué?",
          "Las naranjas siguen siendo más lentas. ¿Por qué ya no las perjudica tanto?",
        ]}
      >
        <p>Cambia a <b>Cosas distintas</b>, sin tocar la otra opción. Compara con la línea gris.</p>
      </Activity>
      <Activity
        number={3}
        title="Igual de rápidas"
        questions={[
          "Con la misma comida y la misma rapidez, ¿gana siempre la misma? Repite la prueba.",
          "¿Se parece lo que ves a la página de la deriva genética?",
          "Y con comidas distintas, ¿cómo quedan las dos líneas?",
        ]}
      >
        <p>Elige <b>Ninguna: igual de rápidas</b> y prueba con <b>Lo mismo</b> y con <b>Cosas distintas</b>.</p>
      </Activity>
      <Activity
        number={4}
        title="El principio de exclusión competitiva"
        questions={[
          "Completa la frase: «Dos especies que necesitan exactamente lo mismo…».",
          "¿Cómo pueden vivir juntas muchas especies en un mismo bosque o en un mismo charco?",
          "Piensa en un ejemplo: aves que comen insectos en distintas partes del árbol, herbívoros que comen distintas plantas…",
        ]}
      >
        <p>Repasa las pruebas anteriores.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        Mundo de {t.size} × {t.size} casillas, {t.population} criaturas, {t.steps} pasos por generación y {MAX_GENERATIONS} generaciones
        por prueba. Dos especies de partida, la mitad cada una, sin mutaciones. La comida es una franja de {t.foodCells} columnas
        ({FOOD_ROOM} casillas, menos de la mitad de la población) a la izquierda, y con comidas distintas otra igual a la derecha.
        Tienen hijos las que acaban sobre la comida (<i>Inside Reproduction Area</i>), y la población no cambia de tamaño.
      </p>
      <p>
        Las azules tienen un gen que las lleva hacia el oeste con fuerza; las naranjas, uno igual (con la misma comida) o hacia
        el este (con comidas distintas), más débil si las azules son más rápidas. Las dos tienen un gen de movimiento al azar,
        que las reparte por la franja.
      </p>
      <p>
        Qué esperar (12 pruebas de cada, con <code>experiments/competition-tune.ts</code>): con la misma comida y azules más
        rápidas, las naranjas desaparecen entre las generaciones 11 y 29 (casi siempre entre la 12 y la 20). Con comidas
        distintas siguen las dos: las naranjas, más lentas, se quedan entre el 5 y el 30 % porque no todas llegan a su comida, pero no
        desaparecen; si son igual de rápidas, quedan cerca del 50 %. Con la misma comida e igual de rápidas, las líneas se
        mueven por azar: al final, cualquier reparto entre 0–100 %, y a veces una desaparece.
      </p>
      <p>
        Ideas clave: competencia interespecífica por un recurso limitado; principio de exclusión competitiva (Gause, con
        <i> Paramecium</i>); el nicho ecológico; el reparto de recursos permite la coexistencia.
      </p>
      <p>
        Limitaciones del modelo: generaciones separadas, un tamaño de población fijo y un solo recurso (el sitio en la comida).
      </p>
    </>
  ),
};

const EN: Config = {
  ...SHARED,
  title: "Can they live together? Competition",
  intro: (
    <>
      <p>
        Two species, the <b>blue</b> ones and the <b>orange</b> ones, live in the same world: they start as half each. At the
        end of each generation, only those on the <b>food</b> (green) have children. Only one creature fits in each cell, and
        <b> not all of them fit</b> on the food.
      </p>
      <p>
        Choose whether they eat the same or different things, and which one is faster. Press <b>Start</b> and see whether they
        can live together.
      </p>
    </>
  ),
  choices: [
    {
      key: "food",
      title: "🍃 What they eat",
      help: "With the same food, both go to the strip on the left. With different food, the blue ones go left and the orange ones go right.",
      options: [{ value: "same", label: "The same" }, { value: "different", label: "Different things" }],
    },
    {
      key: "speed",
      title: "🏃 Which one is faster",
      options: [{ value: "blue", label: "The blue ones" }, { value: "equal", label: "Neither: just as fast" }],
    },
  ],
  series: COMPETITION_KINDS.map((kind) => ({ key: kind.key, label: NAMES.en[kind.key], color: kind.color })),
  together: "Share of the population of each species",
  chartLabel: "Chart of the percentage of blue and orange creatures in each generation",
  counters: (last, state) => [
    { label: "Generation", value: String(state.generation) },
    { label: "Blue", value: last ? percent(last.blue) : "50 %" },
    { label: "Orange", value: last ? percent(last.orange) : "50 %" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const lost = lostSpecies(state.history);
    if (lost) {
      messages.push({
        kind: "warning",
        text: options.food === "same" && options.speed === "blue"
          ? <>In generation <b>{lost.generation}</b> the <b>{NAMES.en[lost.key]}</b> ones disappeared: the blue ones reached the food first and took it from them.</>
          : <>In generation <b>{lost.generation}</b> the <b>{NAMES.en[lost.key]}</b> ones disappeared.</>,
      });
    }
    if (state.finished) {
      if (!lost && options.food === "different") {
        messages.push({ kind: "good", text: <>After {MAX_GENERATIONS} generations both species are still there: each has its own food.</> });
      } else if (!lost && options.speed === "equal") {
        messages.push({ kind: "info", text: <>Both are still there, but the lines go up and down by chance: neither is better than the other. What would happen with many more generations?</> });
      }
      messages.push({ kind: "info", text: <>The test has ended after {MAX_GENERATIONS} generations. Change an option and compare with the grey line.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>No creature was left to have children. Press <b>Set up another test</b>.</> });
    }
    return messages;
  },
  legend: legendSwatches(NAMES.en, "Food"),
  activities: (
    <>
      <Activity
        number={1}
        title="The same food"
        questions={[
          "Before starting: what do you think will happen to each species?",
          "Which species reaches the food first? What happens to the others?",
          "In which generation do the orange ones disappear?",
        ]}
      >
        <p>Choose <b>The same</b> and <b>The blue ones</b>, and start.</p>
      </Activity>
      <Activity
        number={2}
        title="Different food"
        questions={[
          "Does any species disappear now? Why?",
          "The orange ones are still slower. Why does it not harm them as much now?",
        ]}
      >
        <p>Change to <b>Different things</b>, without touching the other option. Compare with the grey line.</p>
      </Activity>
      <Activity
        number={3}
        title="Just as fast"
        questions={[
          "With the same food and the same speed, does the same one always win? Repeat the test.",
          "Does what you see look like the genetic drift page?",
          "And with different food, how do the two lines end up?",
        ]}
      >
        <p>Choose <b>Neither: just as fast</b> and try <b>The same</b> and <b>Different things</b>.</p>
      </Activity>
      <Activity
        number={4}
        title="The competitive exclusion principle"
        questions={[
          "Complete the sentence: “Two species that need exactly the same thing…”.",
          "How can many species live together in the same forest or the same pond?",
          "Think of an example: birds that eat insects in different parts of a tree, herbivores that eat different plants…",
        ]}
      >
        <p>Look back at the previous tests.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        A world of {t.size} × {t.size} cells, {t.population} creatures, {t.steps} steps per generation and {MAX_GENERATIONS} generations
        per test. Two starting species, half each, without mutations. The food is a strip of {t.foodCells} columns ({FOOD_ROOM} cells,
        less than half the population) on the left, and with different food another one like it on the right. Those that end on
        the food have children (<i>Inside Reproduction Area</i>), and the population does not change size.
      </p>
      <p>
        The blue ones have a gene that takes them west strongly; the orange ones have the same one (with the same food) or one
        to the east (with different food), weaker if the blue ones are faster. Both have a random-movement gene, which spreads
        them along the strip.
      </p>
      <p>
        What to expect (12 tests of each, with <code>experiments/competition-tune.ts</code>): with the same food and faster blue
        ones, the orange ones disappear between generations 11 and 29 (nearly always between 12 and 20). With different food
        both stay: the slower orange ones settle between 5 and 30 % because not all of them reach their food, but they do not
        disappear; if they are just as fast, both stay near 50 %. With the same food and the same speed the lines move by
        chance: at the end, any split between 0 and 100 %, and sometimes one disappears.
      </p>
      <p>
        Key ideas: interspecific competition for a limited resource; the competitive exclusion principle (Gause, with
        <i> Paramecium</i>); the ecological niche; resource partitioning allows coexistence.
      </p>
      <p>
        Limitations of the model: separate generations, a fixed population size and a single resource (a place on the food).
      </p>
    </>
  ),
};

const CA: Config = {
  ...SHARED,
  title: "Poden viure juntes? La competència",
  intro: (
    <>
      <p>
        Dues espècies, les <b>blaves</b> i les <b>taronja</b>, viuen al mateix món: comencen sent la meitat cadascuna. Al
        final de cada generació, només les que són sobre el <b>menjar</b> (verd) tenen fills. A cada casella hi cap una
        sola criatura, i al menjar <b>no hi caben totes</b>.
      </p>
      <p>
        Tria si mengen el mateix o coses diferents, i quina és més ràpida. Prem <b>Comença</b> i mira si poden viure juntes.
      </p>
    </>
  ),
  choices: [
    {
      key: "food",
      title: "🍃 Què mengen",
      help: "Amb el mateix menjar, totes dues van a la franja de l'esquerra. Amb menjars diferents, les blaves van a l'esquerra i les taronja a la dreta.",
      options: [{ value: "same", label: "El mateix" }, { value: "different", label: "Coses diferents" }],
    },
    {
      key: "speed",
      title: "🏃 Quina és més ràpida",
      options: [{ value: "blue", label: "Les blaves" }, { value: "equal", label: "Cap: igual de ràpides" }],
    },
  ],
  series: COMPETITION_KINDS.map((kind) => ({ key: kind.key, label: NAMES.ca[kind.key], color: kind.color })),
  together: "Part de la població de cada espècie",
  chartLabel: "Gràfica del percentatge de blaves i de taronja a cada generació",
  counters: (last, state) => [
    { label: "Generació", value: String(state.generation) },
    { label: "Blaves", value: last ? percent(last.blue) : "50 %" },
    { label: "Taronja", value: last ? percent(last.orange) : "50 %" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const lost = lostSpecies(state.history);
    if (lost) {
      messages.push({
        kind: "warning",
        text: options.food === "same" && options.speed === "blue"
          ? <>A la generació <b>{lost.generation}</b> han desaparegut les <b>{NAMES.ca[lost.key]}</b>: les blaves arribaven abans al menjar i els l’han pres.</>
          : <>A la generació <b>{lost.generation}</b> han desaparegut les <b>{NAMES.ca[lost.key]}</b>.</>,
      });
    }
    if (state.finished) {
      if (!lost && options.food === "different") {
        messages.push({ kind: "good", text: <>Després de {MAX_GENERATIONS} generacions continuen les dues espècies: cadascuna té el seu menjar.</> });
      } else if (!lost && options.speed === "equal") {
        messages.push({ kind: "info", text: <>Continuen totes dues, però les línies pugen i baixen per atzar: cap no és millor que l’altra. Què passaria amb moltes més generacions?</> });
      }
      messages.push({ kind: "info", text: <>La prova ha acabat després de {MAX_GENERATIONS} generacions. Canvia una opció i compara-ho amb la línia grisa.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>No ha quedat cap criatura per tenir fills. Prem <b>Prepara una altra prova</b>.</> });
    }
    return messages;
  },
  legend: legendSwatches(NAMES.ca, "Menjar"),
  activities: (
    <>
      <Activity
        number={1}
        title="El mateix menjar"
        questions={[
          "Abans de començar: què creus que passarà amb cada espècie?",
          "Quina espècie arriba abans al menjar? Què els passa a les altres?",
          "A quina generació desapareixen les taronja?",
        ]}
      >
        <p>Tria <b>El mateix</b> i <b>Les blaves</b>, i comença.</p>
      </Activity>
      <Activity
        number={2}
        title="Menjars diferents"
        questions={[
          "Desapareix alguna espècie ara? Per què?",
          "Les taronja continuen sent més lentes. Per què ja no les perjudica tant?",
        ]}
      >
        <p>Canvia a <b>Coses diferents</b>, sense tocar l’altra opció. Compara-ho amb la línia grisa.</p>
      </Activity>
      <Activity
        number={3}
        title="Igual de ràpides"
        questions={[
          "Amb el mateix menjar i la mateixa rapidesa, guanya sempre la mateixa? Repeteix la prova.",
          "S'assembla el que veus a la pàgina de la deriva genètica?",
          "I amb menjars diferents, com queden les dues línies?",
        ]}
      >
        <p>Tria <b>Cap: igual de ràpides</b> i prova amb <b>El mateix</b> i amb <b>Coses diferents</b>.</p>
      </Activity>
      <Activity
        number={4}
        title="El principi d'exclusió competitiva"
        questions={[
          "Completa la frase: «Dues espècies que necessiten exactament el mateix…».",
          "Com poden viure juntes moltes espècies en un mateix bosc o en una mateixa bassa?",
          "Pensa en un exemple: ocells que mengen insectes en diferents parts de l'arbre, herbívors que mengen plantes diferents…",
        ]}
      >
        <p>Repassa les proves anteriors.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        Món de {t.size} × {t.size} caselles, {t.population} criatures, {t.steps} passos per generació i {MAX_GENERATIONS} generacions
        per prova. Dues espècies de partida, la meitat cadascuna, sense mutacions. El menjar és una franja de {t.foodCells} columnes
        ({FOOD_ROOM} caselles, menys de la meitat de la població) a l’esquerra, i amb menjars diferents una altra d’igual a la dreta.
        Tenen fills les que acaben sobre el menjar (<i>Inside Reproduction Area</i>), i la població no canvia de mida.
      </p>
      <p>
        Les blaves tenen un gen que les porta cap a l’oest amb força; les taronja, un d’igual (amb el mateix menjar) o cap a
        l’est (amb menjars diferents), més feble si les blaves són més ràpides. Totes dues tenen un gen de moviment a l’atzar,
        que les reparteix per la franja.
      </p>
      <p>
        Què esperar (12 proves de cada, amb <code>experiments/competition-tune.ts</code>): amb el mateix menjar i blaves més
        ràpides, les taronja desapareixen entre les generacions 11 i 29 (gairebé sempre entre la 12 i la 20). Amb menjars
        diferents continuen totes dues: les taronja, més lentes, es queden entre el 5 i el 30 % perquè no totes arriben al seu
        menjar, però no desapareixen; si són igual de ràpides, queden a prop del 50 %. Amb el mateix menjar i igual de ràpides,
        les línies es mouen per atzar: al final, qualsevol repartiment entre 0 i 100 %, i de vegades una desapareix.
      </p>
      <p>
        Idees clau: competència interespecífica per un recurs limitat; principi d’exclusió competitiva (Gause, amb
        <i> Paramecium</i>); el nínxol ecològic; el repartiment de recursos permet la coexistència.
      </p>
      <p>
        Limitacions del model: generacions separades, una mida de població fixa i un sol recurs (el lloc al menjar).
      </p>
    </>
  ),
};

const CONFIGS: Record<AulaLang, Config> = { es: ES, en: EN, ca: CA };

export default function CompetitionApp({ lang = "es" }: { lang?: AulaLang }) {
  return <EvolutionApp config={CONFIGS[lang]} lang={lang} />;
}
