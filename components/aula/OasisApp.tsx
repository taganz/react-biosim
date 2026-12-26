"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import AulaWorld, { AulaPoint, AulaScenario, AulaSpeed, AulaState } from "@/simulation/aula/AulaWorld";
import { AulaCounts, readAulaBase } from "@/simulation/aula/aulaScenario";
import { applyDrought, countByOasis, OASIS_DEFAULT_OPTIONS, OasisOptions, oasisSimulationData } from "@/simulation/aula/oasisScenario";
import AulaChart, { AulaSeries } from "./AulaChart";
import { Activity, AulaNav, BUTTON_PRIMARY, BUTTON_SECONDARY, Note, Panel, Segmented } from "./AulaUi";
import { AulaLang, AulaLangProvider } from "./aulaLang";

/*
/aula/oasis (and /en/aula/oasis, /ca/aula/oasis), "Desierto y oasis": water as a limiting factor and where living
things live. The food chain of /aula/ecosistema in a desert where it rains only on the oases
(simulation/aula/oasisScenario.ts): plants grow only there, and the animals stay near them. The
student compares one large oasis, the same area broken into four small ones, and one small one,
and can bring a drought that shrinks the oases in the middle of a run.

The same layout as the other classroom pages. The world shows the water of the empty cells, so the
oases are blue and the desert grey. With four oases, a line under the world says how many of them
still have each kind. The previous run stays in grey on the chart. Nothing the student writes is saved.

The scenario is the base of /aula/ecosistema, public/aula/escenario.sim, or the built-in one when it is missing.
*/

const SCENARIO_URL = "/aula/escenario.sim";

const COLORS: Record<keyof AulaCounts, string> = { plants: "#1f8a1f", herbivores: "#2348c4", carnivores: "#c42323" };
const EMOJI: Record<keyof AulaCounts, string> = { plants: "🌱", herbivores: "🐰", carnivores: "🐺" };
const KINDS: (keyof AulaCounts)[] = ["plants", "herbivores", "carnivores"];

/** days of a run: long enough for a drought near day 800 to show its effect */
const DAYS = 2000;

const SCENARIO: AulaScenario<OasisOptions> = {
  simulationData: oasisSimulationData, pauseWhenOnlyPlants: false, maxSteps: () => DAYS, showWater: true,
  // light blue, so that the dark blue herbivores stand out on the oases
  waterColor: [140, 200, 245],
};

/** the kinds that live with each setting */
const KINDS_OF: Record<OasisOptions["life"], (keyof AulaCounts)[]> = {
  plants: ["plants"], herbivores: ["plants", "herbivores"], all: KINDS,
};

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

const sameOptions = (a: OasisOptions, b: OasisOptions) => a.oases === b.oases && a.life === b.life;

type Choice<K extends keyof OasisOptions> = { title: string; help: string; options: { value: OasisOptions[K]; label: string }[] };

const TEXT = {
  es: {
    title: "Desierto y oasis: ¿dónde hay vida?",
    intro: (
      <>
        <p>
          En este mundo solo llueve en los oasis (azules). El resto es desierto (gris). Las plantas
          (verdes) crecen con el agua de su casilla; los herbívoros (azul oscuro) comen plantas, y los
          carnívoros (rojos), herbívoros.
        </p>
        <p>Elige los oasis y quién vive, pulsa <b>Empezar</b> y observa dónde está la vida.</p>
      </>
    ),
    names: { plants: "Plantas", herbivores: "Herbívoros", carnivores: "Carnívoros" } as Record<keyof AulaCounts, string>,
    none: {
      plants: "No queda ninguna planta", herbivores: "No queda ningún herbívoro", carnivores: "No queda ningún carnívoro",
    } as Record<keyof AulaCounts, string>,
    choices: {
      oases: {
        title: "🏝️ Oasis",
        help: "Los cuatro pequeños juntos ocupan lo mismo que el grande. El pequeño es como uno de ellos.",
        options: [{ value: "large", label: "Uno grande" }, { value: "four", label: "Cuatro pequeños" }, { value: "small", label: "Uno pequeño" }],
      },
      life: {
        title: "🌱 Quién vive",
        help: "Los herbívoros comen plantas; los carnívoros, herbívoros.",
        options: [{ value: "plants", label: "Solo plantas" }, { value: "herbivores", label: "Plantas y herbívoros" }, { value: "all", label: "Las tres" }],
      },
    } as { [K in keyof OasisOptions]: Choice<K> },
    speeds: [
      { value: "slow", label: "Lenta" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Rápida" },
    ] as { value: AulaSpeed; label: string }[],
    world: "El mundo",
    worldMap: "Mapa del mundo: los oasis en azul, el desierto en gris, y los seres vivos",
    previewNote: <><b>Vista previa:</b> así empieza. Pulsa <b>▶ Empezar</b>.</>,
    allDeadOn: (step: number) => `Han desaparecido todos los seres vivos el día ${step}.`,
    countsNow: "Cuántos hay ahora",
    day: "Día",
    byOasis: "Oasis donde quedan…",
    ofFour: (n: number) => `${n} de 4`,
    controls: "Controles y gráficas",
    prepareTitle: "1. Prepara la prueba",
    loading: "Cargando…",
    start: "▶ Empezar",
    again: "↺ Preparar otra prueba",
    pause: "⏸ Pausa",
    resume: "▶ Seguir",
    drought: "☀️ Sequía",
    droughtHelp: "Durante la prueba: los oasis se encogen a la mitad de ancho. Fuera de ellos deja de llover.",
    droughtOn: (step: number) => `Ha llegado la sequía el día ${step}.`,
    droughtLabel: "Sequía",
    pending: <>Has cambiado las opciones. Pulsa <b>Preparar otra prueba</b> para probarlas.</>,
    startError: "No se ha podido empezar con estas opciones. Prueba con otras, o avisa a tu profesor o profesora.",
    observe: "2. Observa",
    speed: "Velocidad",
    chart: { label: "Gráficas del número de plantas, herbívoros y carnívoros a lo largo del tiempo", time: "Tiempo (días)" },
    previous: "Prueba anterior",
    extinct: (none: string, step: number) => `${none}: se han extinguido el día ${step}.`,
    allDead: <>Han desaparecido todos los seres vivos. Pulsa <b>Preparar otra prueba</b>.</>,
    finished: <>La prueba ha terminado: han pasado 2.000 días. Cambia una opción y pulsa <b>Preparar otra prueba</b> para comparar.</>,
    dayOf: (day: number) => <>Día <b>{day}</b> de 2.000</>,
    describe: (o: OasisOptions, drought: boolean) =>
      `${{ large: "un oasis grande", four: "cuatro oasis pequeños", small: "un oasis pequeño" }[o.oases]}, ${{ plants: "solo plantas", herbivores: "plantas y herbívoros", all: "las tres" }[o.life]}${drought ? ", con sequía" : ""}`,
    activities: "Actividades",
    activitiesIntro: "Antes de cada prueba, escribe qué crees que pasará. Después compruébalo y anota lo que has visto. Lo que escribes aquí no se guarda: cópialo en tu cuaderno antes de cerrar la página. Cada prueba dura 2.000 días.",
    chance: "Cada vez que empiezas, el mundo es un poco distinto: los seres vivos se colocan al azar. Si un resultado te sorprende, repite la prueba.",
    teacher: "Para el profesorado: el modelo",
    builtIn: "No se ha podido cargar el escenario de la página; se usa el integrado, que no está ajustado para esta actividad.",
  },
  en: {
    title: "Desert and oases: where is there life?",
    intro: (
      <>
        <p>
          In this world it only rains on the oases (blue). The rest is desert (grey). Plants (green) grow
          with the water of their cell; herbivores (dark blue) eat plants, and carnivores (red) eat
          herbivores.
        </p>
        <p>Choose the oases and who lives, press <b>Start</b> and watch where life is.</p>
      </>
    ),
    names: { plants: "Plants", herbivores: "Herbivores", carnivores: "Carnivores" } as Record<keyof AulaCounts, string>,
    none: { plants: "No plants left", herbivores: "No herbivores left", carnivores: "No carnivores left" } as Record<keyof AulaCounts, string>,
    choices: {
      oases: {
        title: "🏝️ Oases",
        help: "The four small ones together cover as much as the large one. The small one is like one of them.",
        options: [{ value: "large", label: "One large" }, { value: "four", label: "Four small" }, { value: "small", label: "One small" }],
      },
      life: {
        title: "🌱 Who lives",
        help: "Herbivores eat plants; carnivores eat herbivores.",
        options: [{ value: "plants", label: "Only plants" }, { value: "herbivores", label: "Plants and herbivores" }, { value: "all", label: "All three" }],
      },
    } as { [K in keyof OasisOptions]: Choice<K> },
    speeds: [
      { value: "slow", label: "Slow" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Fast" },
    ] as { value: AulaSpeed; label: string }[],
    world: "The world",
    worldMap: "Map of the world: the oases in blue, the desert in grey, and the living things",
    previewNote: <><b>Preview:</b> this is how it starts. Press <b>▶ Start</b>.</>,
    allDeadOn: (step: number) => `All living things had disappeared by day ${step}.`,
    countsNow: "How many there are now",
    day: "Day",
    byOasis: "Oases that still have…",
    ofFour: (n: number) => `${n} of 4`,
    controls: "Controls and charts",
    prepareTitle: "1. Set up the test",
    loading: "Loading…",
    start: "▶ Start",
    again: "↺ Set up another test",
    pause: "⏸ Pause",
    resume: "▶ Continue",
    drought: "☀️ Drought",
    droughtHelp: "During the test: the oases shrink to half their width. Outside them it stops raining.",
    droughtOn: (step: number) => `The drought came on day ${step}.`,
    droughtLabel: "Drought",
    pending: <>You have changed the options. Press <b>Set up another test</b> to try them.</>,
    startError: "It could not start with these options. Try others, or tell your teacher.",
    observe: "2. Observe",
    speed: "Speed",
    chart: { label: "Charts of the number of plants, herbivores and carnivores over time", time: "Time (days)" },
    previous: "Previous test",
    extinct: (none: string, step: number) => `${none}: they died out on day ${step}.`,
    allDead: <>All living things have disappeared. Press <b>Set up another test</b>.</>,
    finished: <>The test is over: 2,000 days have passed. Change an option and press <b>Set up another test</b> to compare.</>,
    dayOf: (day: number) => <>Day <b>{day}</b> of 2,000</>,
    describe: (o: OasisOptions, drought: boolean) =>
      `${{ large: "one large oasis", four: "four small oases", small: "one small oasis" }[o.oases]}, ${{ plants: "only plants", herbivores: "plants and herbivores", all: "all three" }[o.life]}${drought ? ", with a drought" : ""}`,
    activities: "Activities",
    activitiesIntro: "Before each test, write what you think will happen. Then check it and write down what you saw. What you write here is not saved: copy it into your notebook before closing the page. Each test lasts 2,000 days.",
    chance: "Every time you start, the world is a little different: living things are placed at random. If a result surprises you, repeat the test.",
    teacher: "For teachers: the model",
    builtIn: "The page's scenario could not be loaded; the built-in one is used, which is not tuned for this activity.",
  },
  ca: {
    title: "Desert i oasis: on hi ha vida?",
    intro: (
      <>
        <p>
          En aquest món només plou als oasis (blaus). La resta és desert (gris). Les plantes
          (verdes) creixen amb l’aigua de la seva casella; els herbívors (blau fosc) mengen plantes, i els
          carnívors (vermells), herbívors.
        </p>
        <p>Tria els oasis i qui hi viu, prem <b>Comença</b> i observa on és la vida.</p>
      </>
    ),
    names: { plants: "Plantes", herbivores: "Herbívors", carnivores: "Carnívors" } as Record<keyof AulaCounts, string>,
    none: {
      plants: "No queda cap planta", herbivores: "No queda cap herbívor", carnivores: "No queda cap carnívor",
    } as Record<keyof AulaCounts, string>,
    choices: {
      oases: {
        title: "🏝️ Oasis",
        help: "Els quatre petits junts ocupen el mateix que el gran. El petit és com un d'ells.",
        options: [{ value: "large", label: "Un de gran" }, { value: "four", label: "Quatre de petits" }, { value: "small", label: "Un de petit" }],
      },
      life: {
        title: "🌱 Qui hi viu",
        help: "Els herbívors mengen plantes; els carnívors, herbívors.",
        options: [{ value: "plants", label: "Només plantes" }, { value: "herbivores", label: "Plantes i herbívors" }, { value: "all", label: "Les tres" }],
      },
    } as { [K in keyof OasisOptions]: Choice<K> },
    speeds: [
      { value: "slow", label: "Lenta" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Ràpida" },
    ] as { value: AulaSpeed; label: string }[],
    world: "El món",
    worldMap: "Mapa del món: els oasis en blau, el desert en gris, i els éssers vius",
    previewNote: <><b>Vista prèvia:</b> així comença. Prem <b>▶ Comença</b>.</>,
    allDeadOn: (step: number) => `Han desaparegut tots els éssers vius el dia ${step}.`,
    countsNow: "Quants n'hi ha ara",
    day: "Dia",
    byOasis: "Oasis on queden…",
    ofFour: (n: number) => `${n} de 4`,
    controls: "Controls i gràfiques",
    prepareTitle: "1. Prepara la prova",
    loading: "Carregant…",
    start: "▶ Comença",
    again: "↺ Prepara una altra prova",
    pause: "⏸ Pausa",
    resume: "▶ Continua",
    drought: "☀️ Sequera",
    droughtHelp: "Durant la prova: els oasis s'encongeixen a la meitat d'amplada. Fora d'ells deixa de ploure.",
    droughtOn: (step: number) => `Ha arribat la sequera el dia ${step}.`,
    droughtLabel: "Sequera",
    pending: <>Has canviat les opcions. Prem <b>Prepara una altra prova</b> per provar-les.</>,
    startError: "No s'ha pogut començar amb aquestes opcions. Prova'n d'altres, o avisa el teu professor o professora.",
    observe: "2. Observa",
    speed: "Velocitat",
    chart: { label: "Gràfiques del nombre de plantes, herbívors i carnívors al llarg del temps", time: "Temps (dies)" },
    previous: "Prova anterior",
    extinct: (none: string, step: number) => `${none}: s'han extingit el dia ${step}.`,
    allDead: <>Han desaparegut tots els éssers vius. Prem <b>Prepara una altra prova</b>.</>,
    finished: <>La prova ha acabat: han passat 2.000 dies. Canvia una opció i prem <b>Prepara una altra prova</b> per comparar.</>,
    dayOf: (day: number) => <>Dia <b>{day}</b> de 2.000</>,
    describe: (o: OasisOptions, drought: boolean) =>
      `${{ large: "un oasi gran", four: "quatre oasis petits", small: "un oasi petit" }[o.oases]}, ${{ plants: "només plantes", herbivores: "plantes i herbívors", all: "les tres" }[o.life]}${drought ? ", amb sequera" : ""}`,
    activities: "Activitats",
    activitiesIntro: "Abans de cada prova, escriu què creus que passarà. Després comprova-ho i anota el que has vist. El que escrius aquí no es desa: copia-ho al teu quadern abans de tancar la pàgina. Cada prova dura 2.000 dies.",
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
        title="¿Dónde crecen las plantas?"
        questions={[
          "¿Dónde crecen las plantas? ¿Hay alguna en el desierto?",
          "Mira el borde del oasis: aparecen plantas pequeñas fuera y desaparecen. ¿De dónde salen? ¿Por qué no crecen?",
          "¿Qué factor del ambiente decide dónde puede haber plantas?",
        ]}
      >
        <p>Elige <b>Uno grande</b> y <b>Solo plantas</b>.</p>
      </Activity>
      <Activity
        number={2}
        title="Los animales siguen a la comida"
        questions={[
          "¿Dónde están los herbívoros y los carnívoros? ¿Se van al desierto?",
          "Los animales no necesitan lluvia: ¿por qué no viven en el desierto?",
        ]}
      >
        <p>Con <b>Uno grande</b>, elige <b>Las tres</b>.</p>
      </Activity>
      <Activity
        number={3}
        title="Un oasis pequeño"
        questions={[
          "¿Cuántos hay de cada uno, comparado con el oasis grande (en gris)?",
          "¿Aguanta la cadena los 2.000 días? ¿Qué desaparece primero y qué pasa después? Repite la prueba: ¿pasa siempre?",
          "¿Por qué una población pequeña desaparece con más facilidad? ¿Por qué los grandes depredadores, como el lince o el lobo, necesitan espacios naturales grandes?",
        ]}
      >
        <p>Con <b>Las tres</b>, prueba <b>Uno pequeño</b> justo después del grande.</p>
      </Activity>
      <Activity
        number={4}
        title="Un oasis roto en cuatro"
        questions={[
          "Los cuatro oasis juntos son tan grandes como el oasis grande. ¿Hay tantos seres vivos? Compara con la prueba anterior.",
          "Mira debajo del mundo cuántos oasis conservan cada especie. Cuando un oasis se queda sin plantas, ¿vuelven a crecer allí? ¿Por qué?",
          "Una carretera o unos campos de cultivo pueden partir un bosque en trozos. ¿Qué les pasaría a sus animales? ¿Para qué sirve un corredor ecológico?",
        ]}
      >
        <p>Con <b>Las tres</b>, elige <b>Cuatro pequeños</b>.</p>
      </Activity>
      <Activity
        number={5}
        title="La sequía"
        questions={[
          "Antes de pulsar: ¿qué crees que pasará con cada especie?",
          "¿Qué pasa con las plantas del borde? ¿Y con los herbívoros y los carnívoros? ¿En qué orden bajan?",
          "¿Qué relación tiene con la desertificación y el cambio climático?",
        ]}
      >
        <p>Con <b>Uno grande</b> y <b>Las tres</b>, pulsa <b>Sequía</b> hacia el día 800.</p>
      </Activity>
    </>
  ),
  en: (
    <>
      <Activity
        number={1}
        title="Where do plants grow?"
        questions={[
          "Where do the plants grow? Are there any in the desert?",
          "Look at the edge of the oasis: small plants appear outside it and disappear. Where do they come from? Why don't they grow?",
          "Which factor of the environment decides where there can be plants?",
        ]}
      >
        <p>Choose <b>One large</b> and <b>Only plants</b>.</p>
      </Activity>
      <Activity
        number={2}
        title="Animals follow their food"
        questions={[
          "Where are the herbivores and the carnivores? Do they go into the desert?",
          "Animals do not need rain: why don't they live in the desert?",
        ]}
      >
        <p>With <b>One large</b>, choose <b>All three</b>.</p>
      </Activity>
      <Activity
        number={3}
        title="A small oasis"
        questions={[
          "How many of each are there, compared with the large oasis (in grey)?",
          "Does the chain last the 2,000 days? What disappears first, and what happens next? Repeat the test: does it always happen?",
          "Why does a small population disappear more easily? Why do large predators, like the lynx or the wolf, need large natural areas?",
        ]}
      >
        <p>With <b>All three</b>, try <b>One small</b> right after the large one.</p>
      </Activity>
      <Activity
        number={4}
        title="An oasis broken into four"
        questions={[
          "The four oases together are as large as the large oasis. Are there as many living things? Compare with the previous test.",
          "Look under the world at how many oases keep each species. When an oasis runs out of plants, do they grow there again? Why?",
          "A road or farmland can break a forest into pieces. What would happen to its animals? What is a wildlife corridor for?",
        ]}
      >
        <p>With <b>All three</b>, choose <b>Four small</b>.</p>
      </Activity>
      <Activity
        number={5}
        title="The drought"
        questions={[
          "Before you press it: what do you think will happen to each species?",
          "What happens to the plants at the edge? And to the herbivores and the carnivores? In what order do they fall?",
          "How is it related to desertification and climate change?",
        ]}
      >
        <p>With <b>One large</b> and <b>All three</b>, press <b>Drought</b> around day 800.</p>
      </Activity>
    </>
  ),
  ca: (
    <>
      <Activity
        number={1}
        title="On creixen les plantes?"
        questions={[
          "On creixen les plantes? N'hi ha cap al desert?",
          "Mira la vora de l'oasi: hi apareixen plantes petites a fora i desapareixen. D'on surten? Per què no creixen?",
          "Quin factor de l'ambient decideix on hi pot haver plantes?",
        ]}
      >
        <p>Tria <b>Un de gran</b> i <b>Només plantes</b>.</p>
      </Activity>
      <Activity
        number={2}
        title="Els animals segueixen el menjar"
        questions={[
          "On són els herbívors i els carnívors? Se'n van al desert?",
          "Els animals no necessiten pluja: per què no viuen al desert?",
        ]}
      >
        <p>Amb <b>Un de gran</b>, tria <b>Les tres</b>.</p>
      </Activity>
      <Activity
        number={3}
        title="Un oasi petit"
        questions={[
          "Quants n'hi ha de cadascun, comparat amb l'oasi gran (en gris)?",
          "Aguanta la cadena els 2.000 dies? Què desapareix primer i què passa després? Repeteix la prova: passa sempre?",
          "Per què una població petita desapareix amb més facilitat? Per què els grans depredadors, com el linx o el llop, necessiten espais naturals grans?",
        ]}
      >
        <p>Amb <b>Les tres</b>, prova <b>Un de petit</b> just després del gran.</p>
      </Activity>
      <Activity
        number={4}
        title="Un oasi trencat en quatre"
        questions={[
          "Els quatre oasis junts són tan grans com l'oasi gran. Hi ha tants éssers vius? Compara-ho amb la prova anterior.",
          "Mira sota el món quants oasis conserven cada espècie. Quan un oasi es queda sense plantes, hi tornen a créixer? Per què?",
          "Una carretera o uns camps de conreu poden partir un bosc a trossos. Què els passaria als seus animals? Per a què serveix un corredor ecològic?",
        ]}
      >
        <p>Amb <b>Les tres</b>, tria <b>Quatre de petits</b>.</p>
      </Activity>
      <Activity
        number={5}
        title="La sequera"
        questions={[
          "Abans de prémer: què creus que passarà amb cada espècie?",
          "Què passa amb les plantes de la vora? I amb els herbívors i els carnívors? En quin ordre baixen?",
          "Quina relació té amb la desertificació i el canvi climàtic?",
        ]}
      >
        <p>Amb <b>Un de gran</b> i <b>Les tres</b>, prem <b>Sequera</b> cap al dia 800.</p>
      </Activity>
    </>
  ),
};

const TEACHER: Record<AulaLang, ReactNode> = {
  es: (
    <>
      <p>
        Es el ecosistema de <code>/aula/ecosistema</code> en un mundo donde solo llueve en los oasis. En el
        simulador los seres vivos están hechos de agua: las plantas la toman de su casilla, y los
        animales, de lo que comen. Fuera de los oasis las casillas están secas, así que las semillas
        que caen en el desierto (las plantas tienen hijos hasta a 2 casillas) no crecen y mueren al cabo
        de un tiempo, y los animales que se alejan no encuentran comida.
      </p>
      <p>
        El oasis grande ocupa una cuarta parte del mundo (100×100 casillas); cada oasis pequeño, una
        cuarta parte del grande. Entre los cuatro oasis hay unas 20 casillas de desierto que las
        semillas no pueden cruzar: un oasis que se queda sin plantas ya no las recupera. La sequía
        encoge cada oasis a la mitad de ancho (una cuarta parte de superficie); las casillas de fuera
        se secan poco a poco.
      </p>
      <p>
        Lo que suele pasar, con las tres especies y en 2.000 días: con el oasis grande, las tres
        aguantan; con el pequeño hay, desde el principio, unas cuatro veces menos de cada una, y casi siempre los
        herbívoros acaban con las plantas y después se hunde toda la cadena; con cuatro oasis cada uno sube y baja por su cuenta, y al
        final suelen quedar plantas solo en uno, dos o tres de ellos. Con solo plantas y herbívoros, los herbívoros se comen las plantas y después
        mueren de hambre, como en <code>/aula/poblaciones</code>.
      </p>
      <p>
        Ficha para el profesorado: <code>docs/user/aula-oasis-ficha-docente.md</code>. El escenario se
        cambia con el de <code>/aula/ecosistema</code> (<code>public/aula/escenario.sim</code>); si lo cambias,
        comprueba esta página también.
      </p>
    </>
  ),
  en: (
    <>
      <p>
        It is the ecosystem of <code>/aula/ecosistema</code> in a world where it only rains on the oases. In the
        simulator living things are made of water: plants take it from their cell, and animals from what
        they eat. Outside the oases the cells are dry, so the seeds that fall in the desert (plants have
        offspring up to 2 cells away) do not grow and die after a while, and the animals that wander off
        find no food.
      </p>
      <p>
        The large oasis covers a quarter of the world (100×100 cells); each small oasis, a quarter of
        the large one. Between the four oases there are about 20 cells of desert that seeds cannot
        cross: an oasis that loses its plants does not get them back. The drought shrinks each oasis to
        half its width (a quarter of its area); the cells outside dry up little by little.
      </p>
      <p>
        What usually happens, with all three species and in 2,000 days: with the large oasis, all three
        hold on; with the small one there are about four times fewer of each, from the start, and
        almost always the herbivores finish the plants and then the whole chain collapses; with four oases each one goes up and down on its own, and in
        the end there are usually plants in only one, two or three of them. With only plants and herbivores, the herbivores eat the plants and then starve, as on
        <code> /aula/poblaciones</code>.
      </p>
      <p>
        Teacher sheet: <code>docs/user/aula-oasis-teacher-sheet.md</code>. The scenario is the one of
        <code> /aula/ecosistema</code> (<code>public/aula/escenario.sim</code>); if you change it, check this page too.
      </p>
    </>
  ),
  ca: (
    <>
      <p>
        És l’ecosistema de <code>/aula/ecosistema</code> en un món on només plou als oasis. Al
        simulador els éssers vius estan fets d’aigua: les plantes la prenen de la seva casella, i els
        animals, del que mengen. Fora dels oasis les caselles són seques, així que les llavors
        que cauen al desert (les plantes tenen fills fins a 2 caselles) no creixen i moren al cap
        d’un temps, i els animals que s’allunyen no troben menjar.
      </p>
      <p>
        L’oasi gran ocupa una quarta part del món (100×100 caselles); cada oasi petit, una
        quarta part del gran. Entre els quatre oasis hi ha unes 20 caselles de desert que les
        llavors no poden travessar: un oasi que es queda sense plantes ja no les recupera. La sequera
        encongeix cada oasi a la meitat d’amplada (una quarta part de superfície); les caselles de fora
        s’assequen a poc a poc.
      </p>
      <p>
        El que sol passar, amb les tres espècies i en 2.000 dies: amb l’oasi gran, les tres
        aguanten; amb el petit n’hi ha, des del principi, unes quatre vegades menys de cadascuna, i gairebé sempre els
        herbívors acaben amb les plantes i després s’enfonsa tota la cadena; amb quatre oasis cadascun puja i baixa pel seu compte, i al
        final solen quedar plantes només en un, dos o tres d’ells. Amb només plantes i herbívors, els herbívors es mengen les plantes i després
        moren de gana, com a <code>/aula/poblaciones</code>.
      </p>
      <p>
        Fitxa per al professorat (en castellà): <code>docs/user/aula-oasis-ficha-docente.md</code>. L’escenari es
        canvia amb el de <code>/aula/ecosistema</code> (<code>public/aula/escenario.sim</code>); si el canvies,
        comprova també aquesta pàgina.
      </p>
    </>
  ),
};

export default function OasisApp({ lang = "es" }: { lang?: AulaLang }) {
  const t = TEXT[lang];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<AulaWorld<OasisOptions> | null>(null);
  const [state, setState] = useState<AulaState | null>(null);
  const [options, setOptions] = useState<OasisOptions>(OASIS_DEFAULT_OPTIONS);
  // the options of the world on screen, a preview or a run; null until the first preview
  const [runOptions, setRunOptions] = useState<OasisOptions | null>(null);
  // the run before it, in grey on the chart
  const [previous, setPrevious] = useState<{ history: readonly AulaPoint[]; options: OasisOptions; drought: number | undefined } | null>(null);
  const [speed, setSpeed] = useState<AulaSpeed>("normal");
  const [ready, setReady] = useState(false);
  const [builtIn, setBuiltIn] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  // with four oases, how many living things of each kind each oasis has, read with every state
  const [byOasis, setByOasis] = useState<AulaCounts[] | null>(null);
  // the oases of the world on screen, for the listener of the world
  const oasesRef = useRef<OasisOptions["oases"] | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const world = new AulaWorld<OasisOptions>(canvas, SCENARIO);
    worldRef.current = world;
    const unsubscribe = world.subscribe((next) => {
      setState(next);
      setByOasis(oasesRef.current === "four" && !next.allDead ? countByOasis(world.controller, "four") : null);
    });
    const observer = new ResizeObserver(() => world.redraw());
    observer.observe(canvas);

    // the scenario of /aula/ecosistema; without it the built-in one, which the world starts with
    let cancelled = false;
    const show = () => {
      try {
        oasesRef.current = OASIS_DEFAULT_OPTIONS.oases;
        world.preview(OASIS_DEFAULT_OPTIONS);
        setRunOptions(OASIS_DEFAULT_OPTIONS);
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
  const prepare = (next: OasisOptions) => {
    const world = worldRef.current;
    if (!world) return;
    const current = world.getState();
    const before = oasesRef.current;
    try {
      oasesRef.current = next.oases;
      world.preview(next);
    } catch (error) {
      oasesRef.current = before;
      setStartError(reason(error));
      return;
    }
    if (runOptions && current.history.length > 1) {
      setPrevious({ history: current.history, options: runOptions, drought: current.changedAt });
    }
    setStartError(null);
    setRunOptions(next);
  };

  // while the world is a preview it follows the options; during a run they wait for the next one
  const changeOptions = (next: OasisOptions) => {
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

  const drought = () => {
    const world = worldRef.current;
    if (!world || !runOptions) return;
    const oases = runOptions.oases;
    world.changeWorld((controller) => applyDrought(controller, oases));
  };

  const changeSpeed = (value: AulaSpeed) => {
    setSpeed(value);
    worldRef.current?.setSpeed(value);
  };

  const preview = state === null || state.preview;
  const started = runOptions !== null && state !== null && !state.preview;
  const shown = ready && runOptions !== null && state !== null;
  const ended = state !== null && (state.allDead || state.finished);
  const pendingChanges = !preview && runOptions !== null && !sameOptions(options, runOptions);
  const living = KINDS_OF[(runOptions ?? options).life];
  const charted = KINDS.filter((key) => living.includes(key) || (previous && KINDS_OF[previous.options.life].includes(key)));
  const series: AulaSeries[] = charted.map((key) => ({ key, label: `${EMOJI[key]} ${t.names[key]}`, color: COLORS[key] }));
  const counts = state?.counts;
  const droughtAt = state?.changedAt;
  const events = [
    ...(droughtAt !== undefined ? [{ step: droughtAt, label: `☀️ ${t.droughtLabel}` }] : []),
  ];

  return (
    <AulaLangProvider lang={lang}>
    <main lang={lang} className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <header className="border-b border-[#ddd] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <AulaNav current="/aula/oasis" />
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

          <ul className="mt-3 grid grid-cols-4 gap-2 text-center" aria-label={t.countsNow}>
            {KINDS.map((key) => (
              <li key={key} className="rounded-lg border border-[#ddd] bg-white px-2 py-2">
                <span className="flex items-center justify-center gap-1 text-sm">
                  <span
                    className="inline-block h-3 w-3 shrink-0 rounded-sm border border-[#888]"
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
          {shown && byOasis && (
            <div className="mt-2 rounded-lg border border-[#ddd] bg-white px-3 py-2 text-sm" role="status">
              <span className="font-bold">{t.byOasis}</span>{" "}
              {living.map((key, index) => (
                <span key={key} className="whitespace-nowrap">
                  {index > 0 && " · "}
                  {EMOJI[key]} {t.names[key].toLowerCase()}: <b className="tabular-nums">{t.ofFour(byOasis.filter((oasis) => oasis[key] > 0).length)}</b>
                </span>
              ))}
            </div>
          )}
          {builtIn && <div className="mt-3"><Note kind="warning">{t.builtIn}</Note></div>}
        </section>

        <section aria-label={t.controls}>
          <Panel title={t.prepareTitle}>
            <Segmented name="oases" {...t.choices.oases} value={options.oases}
              onChange={(oases) => changeOptions({ ...options, oases })} />
            <Segmented name="life" {...t.choices.life} value={options.life}
              onChange={(life) => changeOptions({ ...options, life })} />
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
                <button type="button" onClick={togglePause} disabled={ended} className={BUTTON_SECONDARY}>
                  {state.running ? t.pause : t.resume}
                </button>
              )}
              <button
                type="button"
                onClick={drought}
                disabled={!started || ended || droughtAt !== undefined}
                className={BUTTON_SECONDARY}
                aria-describedby="drought-help"
              >
                {t.drought}
              </button>
            </div>
            <p id="drought-help" className="mt-2 text-sm text-[#555]">{t.droughtHelp}</p>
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

          <Panel title={t.observe} aside={<p className="tabular-nums">{t.dayOf(started ? state.step : 0)}</p>}>
            <div className="mb-3 max-w-xs">
              <Segmented name="speed" title={t.speed} value={speed} options={t.speeds} onChange={changeSpeed} />
            </div>
            <AulaChart
              history={state?.history ?? []}
              previous={previous?.history ?? null}
              series={series}
              label={t.chart.label}
              timeLabel={t.chart.time}
              rowHeight={series.length === 1 ? 200 : series.length === 2 ? 130 : 100}
              maxTime={DAYS}
              events={events}
            />
            {previous && (
              <p className="mt-1 flex items-center gap-2 text-sm text-[#555]">
                <svg width="28" height="8" aria-hidden><line x1="0" y1="4" x2="28" y2="4" stroke="#a8a8a8" strokeWidth="2" strokeDasharray="5 3" /></svg>
                {t.previous}: {t.describe(previous.options, previous.drought !== undefined)}
              </p>
            )}
            <div role="status" className="mt-2 space-y-1">
              {droughtAt !== undefined && <Note kind="warning">☀️ {t.droughtOn(droughtAt)}</Note>}
              {state?.extinct.map(({ level, step }) => (
                <Note key={level} kind="bad">{EMOJI[level]} {t.extinct(t.none[level], step)}</Note>
              ))}
              {state?.allDead && <Note kind="bad"><b>{t.allDead}</b></Note>}
              {state?.finished && !state.allDead && <Note kind="info">{t.finished}</Note>}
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
