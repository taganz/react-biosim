"use client";

import {
  climateChangeZone, measureSelection, SELECTION_DEFAULT_OPTIONS, SELECTION_MUTATION, SELECTION_POPULATION, SELECTION_SIZE,
  SELECTION_STEPS, selectionOverrides, SelectionOptions, SelectionScore, ZONE_COLOR,
} from "@/simulation/aula/evolutionScenarios";
import type { GenerationsState } from "@/simulation/aula/GenerationsWorld";
import EvolutionApp, { EvolutionConfig, Message } from "./EvolutionApp";
import { Activity } from "./AulaUi";
import type { AulaLang } from "./aulaLang";

/*
/aula/seleccion (and /en/aula/seleccion, /ca/aula/seleccion), "¿Quién sobrevive?": natural selection. Creatures with random genes move about;
at the end of each generation only those in the safe zone have children, which inherit their genes
with the odd mutation. The student picks where the zone is and how big, and watches the share
that reaches it grow from what chance gives to nearly all.

Two more phases on the same page: how many mutations there are (none, normal, many), and a climate
change, a button that moves the safe zone to the other side during a run. Without mutations the
population adapts as well at first, from the variation of generation 1, but cannot follow the zone
when it moves; with many it follows it in a few generations, but fewer reach the zone before
(experiments/climate-tune.ts).
*/

const MAX_GENERATIONS = 40;

const percent = (value: number) => `${Math.round(value)} %`;

const firstAt = (history: readonly (SelectionScore & { generation: number })[], threshold: number) =>
  history.find((point) => point.survivalPercent >= threshold)?.generation;

type Config = EvolutionConfig<SelectionOptions, SelectionScore>;

type History = GenerationsState<SelectionScore>["history"];

/** the milestones of a run: before the climate change, and after it */
function milestones(state: GenerationsState<SelectionScore>) {
  const change = state.mapChangedAt;
  const before: History = change === null ? state.history : state.history.filter((point) => point.generation < change);
  const after: History = change === null ? [] : state.history.filter((point) => point.generation > change);
  return {
    change,
    half: firstAt(before, 50),
    most: firstAt(before, 90),
    back: after.find((point) => point.survivalPercent >= 50)?.generation,
  };
}

/** what does not depend on the language */
const SHARED = {
  path: "/aula/seleccion",
  defaultOptions: SELECTION_DEFAULT_OPTIONS,
  overrides: selectionOverrides,
  measure: measureSelection,
  maxGenerations: MAX_GENERATIONS,
} satisfies Partial<Config>;

const ES: Config = {
  ...SHARED,
  title: "¿Quién sobrevive? La selección natural",
  intro: (
    <>
      <p>
        Cada cuadrado es una criatura que se mueve según sus genes. Al final de cada generación, solo
        las que están en la <b>zona segura</b> (verde) tienen descendencia. Sus hijos heredan sus
        genes, a veces con alguna mutación.
      </p>
      <p>Elige dónde está la zona segura, pulsa <b>Empezar</b> y observa qué pasa generación tras generación.</p>
    </>
  ),
  choices: [
    {
      key: "zone",
      title: "🟩 Dónde está la zona segura",
      options: [{ value: "left", label: "Izquierda" }, { value: "right", label: "Derecha" }, { value: "corners", label: "Esquinas" }],
    },
    {
      key: "size",
      title: "📏 Tamaño de la zona segura",
      options: [{ value: "large", label: "Grande" }, { value: "small", label: "Pequeña" }],
    },
    {
      key: "mutation",
      title: "🧬 Mutaciones",
      help: "Cambios al azar en los genes al pasar de madres o padres a hijos.",
      options: [{ value: "none", label: "Ninguna" }, { value: "normal", label: "Normales" }, { value: "high", label: "Muchas" }],
    },
  ],
  mapChange: {
    label: "🌡️ Cambio climático",
    help: "La zona segura pasa al otro lado (desde las esquinas, a la izquierda). Púlsalo cuando casi todas lleguen a la zona.",
    overrides: (options) => selectionOverrides({ ...options, zone: climateChangeZone(options.zone) }),
    marker: "Cambio climático",
  },
  series: [{ key: "survivalPercent", label: "Criaturas que llegan a la zona segura", color: "#1f8a1f" }],
  chartLabel: "Gráfica del porcentaje de criaturas que llegan a la zona segura en cada generación",
  counters: (last, state) => [
    { label: "Generación", value: String(state.generation) },
    { label: "Llegan a la zona (última)", value: last ? percent(last.survivalPercent) : "…" },
    { label: "Criaturas", value: String(SELECTION_POPULATION) },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const { history } = state;
    if (history.length > 0) {
      messages.push({
        kind: "info",
        text: <>En la generación 1 ha llegado a la zona segura el <b>{percent(history[0].survivalPercent)}</b>. Sus genes son al azar: las que llegan, llegan por casualidad.</>,
      });
    }
    const { change, half, most, back } = milestones(state);
    if (half !== undefined && half > 1) {
      messages.push({ kind: "good", text: <>En la generación <b>{half}</b> ya llega más de la mitad.</> });
    }
    if (most !== undefined && most > 1) {
      messages.push({ kind: "good", text: <>En la generación <b>{most}</b> llegan 9 de cada 10.</> });
    }
    if (change !== null) {
      messages.push({
        kind: "warning",
        text: <>🌡️ En la generación <b>{change}</b> ha cambiado el clima: la zona segura está ahora a la {climateChangeZone(options.zone) === "left" ? "izquierda" : "derecha"}.</>,
      });
    }
    if (back !== undefined) {
      messages.push({ kind: "good", text: <>En la generación <b>{back}</b> vuelve a llegar más de la mitad, ahora a la nueva zona.</> });
    }
    if (state.extinct && change !== null) {
      messages.push({ kind: "bad", text: <>Ninguna criatura ha llegado a la nueva zona segura: la población se ha extinguido. Pulsa <b>Preparar otra prueba</b>.</> });
    } else if (state.extinct) {
      messages.push({ kind: "bad", text: <>Ninguna criatura ha llegado a la zona segura: la población se ha extinguido. Pulsa <b>Preparar otra prueba</b>.</> });
    } else if (state.finished) {
      messages.push({ kind: "info", text: <>La prueba ha terminado después de {MAX_GENERATIONS} generaciones. Cambia una opción y empieza de nuevo para comparar.</> });
    }
    return messages;
  },
  legend: (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: ZONE_COLOR }} aria-hidden />
        Zona segura
      </span>
      <span>Cada color de criatura es un tipo de genes: las del mismo color se parecen.</span>
    </p>
  ),
  activities: (
    <>
      <Activity
        number={1}
        title="La primera generación"
        questions={[
          "¿Las criaturas van hacia la zona segura, o se mueven cada una a su manera?",
          "¿Cuántas llegan a la zona? ¿Por qué crees que llegan esas y no otras?",
        ]}
      >
        <p>Elige <b>Izquierda</b> y <b>Grande</b>, pon la velocidad <b>Lenta</b> y empieza. Mira solo la generación 1.</p>
      </Activity>
      <Activity
        number={2}
        title="Generación tras generación"
        questions={[
          "¿Qué pasa con el porcentaje que llega a la zona? ¿Sube poco a poco o de golpe?",
          "¿Cambian los colores de las criaturas? ¿Qué significa que casi todas sean del mismo color?",
          "¿Las criaturas aprenden el camino? Piensa qué pasa con las que no llegan.",
        ]}
      >
        <p>Deja que la prueba continúe con la velocidad <b>Normal</b> o <b>Rápida</b> hasta el final.</p>
      </Activity>
      <Activity
        number={3}
        title="Otra zona, otro resultado"
        questions={[
          "Antes de empezar: ¿qué harán las criaturas al final? ¿Lo mismo que antes?",
          "Compara las dos líneas de la gráfica. ¿En qué se parecen y en qué se diferencian?",
        ]}
      >
        <p>Cambia la zona a <b>Derecha</b> y empieza de nuevo. La prueba anterior se queda en gris en la gráfica.</p>
      </Activity>
      <Activity
        number={4}
        title="Un reto más difícil"
        questions={[
          "¿Con las esquinas cuesta más o menos generaciones llegar a la mitad? ¿Por qué?",
          "¿Y con la zona pequeña? ¿Cambia más la primera generación o la última?",
        ]}
      >
        <p>Prueba con <b>Esquinas</b>, y después con una zona <b>Pequeña</b>.</p>
      </Activity>
      <Activity
        number={5}
        title="¿Hacen falta las mutaciones?"
        questions={[
          "Sin mutaciones, ¿se adapta la población? Si los hijos son copias exactas, ¿de dónde sale la variación?",
          "Con muchas mutaciones, ¿llegan tantas a la zona al final? ¿Por qué algunos hijos de las que llegan ya no llegan?",
        ]}
      >
        <p>Con <b>Izquierda</b> y <b>Grande</b>, prueba <b>Mutaciones: Ninguna</b> y después <b>Muchas</b>. Compara con la línea gris.</p>
      </Activity>
      <Activity
        number={6}
        title="El clima cambia"
        questions={[
          "Justo después del cambio, ¿cuántas llegan a la nueva zona? ¿Por qué?",
          "¿Con qué mutaciones se recupera la población? ¿Con cuáles se extingue?",
          "Un rasgo que era una ventaja, ¿lo sigue siendo? ¿Por qué es importante la variación cuando el ambiente cambia?",
        ]}
      >
        <p>
          Con <b>Mutaciones: Normales</b>, empieza y, cuando casi todas lleguen a la zona (hacia la generación 15), pulsa
          <b> Cambio climático</b>. Repite con <b>Ninguna</b> y con <b>Muchas</b>.
        </p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        Mundo de {SELECTION_SIZE} × {SELECTION_SIZE} casillas, {SELECTION_POPULATION} criaturas y {SELECTION_STEPS} pasos
        por generación; {MAX_GENERATIONS} generaciones por prueba. La primera generación tiene genes al azar (4 genes, hasta 6).
        Al final de cada generación tienen descendencia las criaturas que están dentro de la zona segura (método de selección
        <i> Inside Reproduction Area</i>). Mutaciones: ninguna; normales, probabilidad {SELECTION_MUTATION.normal.gene.toLocaleString("es-ES")} por gen;
        muchas, {SELECTION_MUTATION.high.gene.toLocaleString("es-ES")} por gen. Sin metabolismo: nadie muere por el camino.
      </p>
      <p>
        Sentidos: posición horizontal y vertical, edad, oscilador, azar y distancia a los bordes. Acciones: moverse en los
        cuatro sentidos, al azar o seguir recto. El color de cada criatura sale de sus genes.
      </p>
      <p>
        Qué esperar: con la zona a la izquierda o a la derecha, más de la mitad llega en 3 o 4 generaciones, y más del 90 %
        poco después. Con las esquinas, la mitad tarda entre 6 y 20 generaciones y se queda entre el 50 y el 70 %: para ir a
        la esquina más cercana hacen falta genes que combinen las dos posiciones. La zona pequeña cambia sobre todo la
        primera generación (menos llegan por azar).
      </p>
      <p>
        Mutaciones: sin ellas la población se adapta igual al principio, porque la primera generación ya es muy variada (la
        selección actúa sobre la variación que hay); con muchas se queda alrededor del 85 % en vez del 95 %, porque parte de
        los hijos pierde lo que heredó. El cambio climático mueve la zona sin empezar de nuevo. Justo después casi ninguna
        llega: sin mutaciones la población no se recupera (1–2 %) o se extingue; con mutaciones normales se extingue en más
        de la mitad de las pruebas y, si no, tarda 8–25 generaciones; con muchas se recupera siempre, en 5–10 generaciones.
      </p>
      <p>
        Limitaciones del modelo: reproducción asexual, sin competencia por la comida, y la selección es todo o nada al final
        de cada generación.
      </p>
    </>
  ),
};

const EN: Config = {
  ...SHARED,
  title: "Who survives? Natural selection",
  intro: (
    <>
      <p>
        Each square is a creature that moves according to its genes. At the end of each generation, only
        those in the <b>safe zone</b> (green) have offspring. Their children inherit their genes, sometimes
        with a mutation.
      </p>
      <p>Choose where the safe zone is, press <b>Start</b> and watch what happens generation after generation.</p>
    </>
  ),
  choices: [
    {
      key: "zone",
      title: "🟩 Where the safe zone is",
      options: [{ value: "left", label: "Left" }, { value: "right", label: "Right" }, { value: "corners", label: "Corners" }],
    },
    {
      key: "size",
      title: "📏 Size of the safe zone",
      options: [{ value: "large", label: "Large" }, { value: "small", label: "Small" }],
    },
    {
      key: "mutation",
      title: "🧬 Mutations",
      help: "Random changes in the genes from parent to child.",
      options: [{ value: "none", label: "None" }, { value: "normal", label: "Normal" }, { value: "high", label: "Many" }],
    },
  ],
  mapChange: {
    label: "🌡️ Climate change",
    help: "The safe zone moves to the other side (from the corners, to the left). Press it when nearly all of them reach the zone.",
    overrides: (options) => selectionOverrides({ ...options, zone: climateChangeZone(options.zone) }),
    marker: "Climate change",
  },
  series: [{ key: "survivalPercent", label: "Creatures that reach the safe zone", color: "#1f8a1f" }],
  chartLabel: "Chart of the percentage of creatures that reach the safe zone in each generation",
  counters: (last, state) => [
    { label: "Generation", value: String(state.generation) },
    { label: "Reach the zone (last)", value: last ? percent(last.survivalPercent) : "…" },
    { label: "Creatures", value: String(SELECTION_POPULATION) },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const { history } = state;
    if (history.length > 0) {
      messages.push({
        kind: "info",
        text: <>In generation 1, <b>{percent(history[0].survivalPercent)}</b> reached the safe zone. Their genes are random: those that get there, get there by chance.</>,
      });
    }
    const { change, half, most, back } = milestones(state);
    if (half !== undefined && half > 1) {
      messages.push({ kind: "good", text: <>By generation <b>{half}</b>, more than half get there.</> });
    }
    if (most !== undefined && most > 1) {
      messages.push({ kind: "good", text: <>By generation <b>{most}</b>, 9 out of 10 get there.</> });
    }
    if (change !== null) {
      messages.push({
        kind: "warning",
        text: <>🌡️ In generation <b>{change}</b> the climate changed: the safe zone is now on the {climateChangeZone(options.zone)}.</>,
      });
    }
    if (back !== undefined) {
      messages.push({ kind: "good", text: <>By generation <b>{back}</b>, more than half get there again, now to the new zone.</> });
    }
    if (state.extinct && change !== null) {
      messages.push({ kind: "bad", text: <>No creature reached the new safe zone: the population has died out. Press <b>Set up another test</b>.</> });
    } else if (state.extinct) {
      messages.push({ kind: "bad", text: <>No creature reached the safe zone: the population has died out. Press <b>Set up another test</b>.</> });
    } else if (state.finished) {
      messages.push({ kind: "info", text: <>The test has ended after {MAX_GENERATIONS} generations. Change an option and start again to compare.</> });
    }
    return messages;
  },
  legend: (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: ZONE_COLOR }} aria-hidden />
        Safe zone
      </span>
      <span>Each creature colour is a type of genes: creatures of the same colour are alike.</span>
    </p>
  ),
  activities: (
    <>
      <Activity
        number={1}
        title="The first generation"
        questions={[
          "Do the creatures head for the safe zone, or does each one move in its own way?",
          "How many reach the zone? Why do you think those ones get there and not others?",
        ]}
      >
        <p>Choose <b>Left</b> and <b>Large</b>, set the speed to <b>Slow</b> and start. Look only at generation 1.</p>
      </Activity>
      <Activity
        number={2}
        title="Generation after generation"
        questions={[
          "What happens to the percentage that reaches the zone? Does it rise little by little or all at once?",
          "Do the colours of the creatures change? What does it mean that nearly all are the same colour?",
          "Do the creatures learn the way? Think about what happens to those that do not get there.",
        ]}
      >
        <p>Let the test carry on at <b>Normal</b> or <b>Fast</b> speed until the end.</p>
      </Activity>
      <Activity
        number={3}
        title="Another zone, another result"
        questions={[
          "Before starting: what will the creatures do in the end? The same as before?",
          "Compare the two lines on the chart. How are they alike and how are they different?",
        ]}
      >
        <p>Change the zone to <b>Right</b> and start again. The previous test stays in grey on the chart.</p>
      </Activity>
      <Activity
        number={4}
        title="A harder challenge"
        questions={[
          "With the corners, does it take more or fewer generations to reach half? Why?",
          "And with the small zone? Does the first generation change more, or the last?",
        ]}
      >
        <p>Try <b>Corners</b>, and then a <b>Small</b> zone.</p>
      </Activity>
      <Activity
        number={5}
        title="Are mutations needed?"
        questions={[
          "Without mutations, does the population adapt? If children are exact copies, where does the variation come from?",
          "With many mutations, do as many reach the zone in the end? Why do some children of those that get there no longer get there?",
        ]}
      >
        <p>With <b>Left</b> and <b>Large</b>, try <b>Mutations: None</b> and then <b>Many</b>. Compare with the grey line.</p>
      </Activity>
      <Activity
        number={6}
        title="The climate changes"
        questions={[
          "Right after the change, how many reach the new zone? Why?",
          "With which mutations does the population recover? With which does it die out?",
          "Is a trait that was an advantage still one? Why does variation matter when the environment changes?",
        ]}
      >
        <p>
          With <b>Mutations: Normal</b>, start and, when nearly all of them reach the zone (around generation 15), press
          <b> Climate change</b>. Repeat with <b>None</b> and with <b>Many</b>.
        </p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        A world of {SELECTION_SIZE} × {SELECTION_SIZE} cells, {SELECTION_POPULATION} creatures and {SELECTION_STEPS} steps
        per generation; {MAX_GENERATIONS} generations per test. The first generation has random genes (4 genes, up to 6).
        At the end of each generation the creatures inside the safe zone have offspring (selection method
        <i> Inside Reproduction Area</i>). Mutations: none; normal, probability {SELECTION_MUTATION.normal.gene} per gene; many,
        {SELECTION_MUTATION.high.gene} per gene. No metabolism: nobody dies on the way.
      </p>
      <p>
        Senses: horizontal and vertical position, age, oscillator, random and distance to the edges. Actions: move in the
        four directions, at random or straight on. The colour of each creature comes from its genes.
      </p>
      <p>
        What to expect: with the zone on the left or the right, more than half get there in 3 or 4 generations, and more than
        90 % soon after. With the corners, half takes between 6 and 20 generations and it stays between 50 and 70 %: going to
        the nearest corner needs genes that combine both positions. The small zone mainly changes the first generation (fewer
        get there by chance).
      </p>
      <p>
        Mutations: without them the population adapts as well at first, because the first generation is already very varied
        (selection acts on the variation there is); with many it stays around 85 % instead of 95 %, because some children lose
        what they inherited. The climate change moves the zone without starting again. Right after it hardly any get there:
        without mutations the population does not recover (1–2 %) or dies out; with normal mutations it dies out in more
        than half of the tests and otherwise takes 8–25 generations; with many it always recovers, in 5–10 generations.
      </p>
      <p>
        Limitations of the model: asexual reproduction, no competition for food, and selection is all or nothing at the end
        of each generation.
      </p>
    </>
  ),
};

const CA: Config = {
  ...SHARED,
  title: "Qui sobreviu? La selecció natural",
  intro: (
    <>
      <p>
        Cada quadrat és una criatura que es mou segons els seus gens. Al final de cada generació, només
        les que són a la <b>zona segura</b> (verda) tenen descendència. Els seus fills hereten els seus
        gens, de vegades amb alguna mutació.
      </p>
      <p>Tria on és la zona segura, prem <b>Comença</b> i observa què passa generació rere generació.</p>
    </>
  ),
  choices: [
    {
      key: "zone",
      title: "🟩 On és la zona segura",
      options: [{ value: "left", label: "Esquerra" }, { value: "right", label: "Dreta" }, { value: "corners", label: "Cantonades" }],
    },
    {
      key: "size",
      title: "📏 Mida de la zona segura",
      options: [{ value: "large", label: "Gran" }, { value: "small", label: "Petita" }],
    },
    {
      key: "mutation",
      title: "🧬 Mutacions",
      help: "Canvis a l'atzar en els gens en passar de mares o pares a fills.",
      options: [{ value: "none", label: "Cap" }, { value: "normal", label: "Normals" }, { value: "high", label: "Moltes" }],
    },
  ],
  mapChange: {
    label: "🌡️ Canvi climàtic",
    help: "La zona segura passa a l'altre costat (des de les cantonades, a l'esquerra). Prem-lo quan gairebé totes arribin a la zona.",
    overrides: (options) => selectionOverrides({ ...options, zone: climateChangeZone(options.zone) }),
    marker: "Canvi climàtic",
  },
  series: [{ key: "survivalPercent", label: "Criatures que arriben a la zona segura", color: "#1f8a1f" }],
  chartLabel: "Gràfica del percentatge de criatures que arriben a la zona segura a cada generació",
  counters: (last, state) => [
    { label: "Generació", value: String(state.generation) },
    { label: "Arriben a la zona (última)", value: last ? percent(last.survivalPercent) : "…" },
    { label: "Criatures", value: String(SELECTION_POPULATION) },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const { history } = state;
    if (history.length > 0) {
      messages.push({
        kind: "info",
        text: <>A la generació 1 ha arribat a la zona segura el <b>{percent(history[0].survivalPercent)}</b>. Els seus gens són a l’atzar: les que hi arriben, hi arriben per casualitat.</>,
      });
    }
    const { change, half, most, back } = milestones(state);
    if (half !== undefined && half > 1) {
      messages.push({ kind: "good", text: <>A la generació <b>{half}</b> ja hi arriba més de la meitat.</> });
    }
    if (most !== undefined && most > 1) {
      messages.push({ kind: "good", text: <>A la generació <b>{most}</b> hi arriben 9 de cada 10.</> });
    }
    if (change !== null) {
      messages.push({
        kind: "warning",
        text: <>🌡️ A la generació <b>{change}</b> ha canviat el clima: la zona segura ara és a la {climateChangeZone(options.zone) === "left" ? "esquerra" : "dreta"}.</>,
      });
    }
    if (back !== undefined) {
      messages.push({ kind: "good", text: <>A la generació <b>{back}</b> torna a arribar-hi més de la meitat, ara a la nova zona.</> });
    }
    if (state.extinct && change !== null) {
      messages.push({ kind: "bad", text: <>Cap criatura no ha arribat a la nova zona segura: la població s’ha extingit. Prem <b>Prepara una altra prova</b>.</> });
    } else if (state.extinct) {
      messages.push({ kind: "bad", text: <>Cap criatura no ha arribat a la zona segura: la població s’ha extingit. Prem <b>Prepara una altra prova</b>.</> });
    } else if (state.finished) {
      messages.push({ kind: "info", text: <>La prova ha acabat després de {MAX_GENERATIONS} generacions. Canvia una opció i torna a començar per comparar.</> });
    }
    return messages;
  },
  legend: (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: ZONE_COLOR }} aria-hidden />
        Zona segura
      </span>
      <span>Cada color de criatura és un tipus de gens: les del mateix color s’assemblen.</span>
    </p>
  ),
  activities: (
    <>
      <Activity
        number={1}
        title="La primera generació"
        questions={[
          "Les criatures van cap a la zona segura, o es mou cadascuna a la seva manera?",
          "Quantes arriben a la zona? Per què creus que hi arriben aquestes i no unes altres?",
        ]}
      >
        <p>Tria <b>Esquerra</b> i <b>Gran</b>, posa la velocitat <b>Lenta</b> i comença. Mira només la generació 1.</p>
      </Activity>
      <Activity
        number={2}
        title="Generació rere generació"
        questions={[
          "Què passa amb el percentatge que arriba a la zona? Puja a poc a poc o de cop?",
          "Canvien els colors de les criatures? Què vol dir que gairebé totes siguin del mateix color?",
          "Les criatures aprenen el camí? Pensa què passa amb les que no hi arriben.",
        ]}
      >
        <p>Deixa que la prova continuï amb la velocitat <b>Normal</b> o <b>Ràpida</b> fins al final.</p>
      </Activity>
      <Activity
        number={3}
        title="Una altra zona, un altre resultat"
        questions={[
          "Abans de començar: què faran les criatures al final? El mateix que abans?",
          "Compara les dues línies de la gràfica. En què s'assemblen i en què es diferencien?",
        ]}
      >
        <p>Canvia la zona a <b>Dreta</b> i torna a començar. La prova anterior es queda en gris a la gràfica.</p>
      </Activity>
      <Activity
        number={4}
        title="Un repte més difícil"
        questions={[
          "Amb les cantonades costa més o menys generacions arribar a la meitat? Per què?",
          "I amb la zona petita? Canvia més la primera generació o l'última?",
        ]}
      >
        <p>Prova amb <b>Cantonades</b>, i després amb una zona <b>Petita</b>.</p>
      </Activity>
      <Activity
        number={5}
        title="Calen les mutacions?"
        questions={[
          "Sense mutacions, s'adapta la població? Si els fills són còpies exactes, d'on surt la variació?",
          "Amb moltes mutacions, n'arriben tantes a la zona al final? Per què alguns fills de les que hi arriben ja no hi arriben?",
        ]}
      >
        <p>Amb <b>Esquerra</b> i <b>Gran</b>, prova <b>Mutacions: Cap</b> i després <b>Moltes</b>. Compara-ho amb la línia grisa.</p>
      </Activity>
      <Activity
        number={6}
        title="El clima canvia"
        questions={[
          "Just després del canvi, quantes arriben a la nova zona? Per què?",
          "Amb quines mutacions es recupera la població? Amb quines s'extingeix?",
          "Un tret que era un avantatge, ho continua sent? Per què és important la variació quan l'ambient canvia?",
        ]}
      >
        <p>
          Amb <b>Mutacions: Normals</b>, comença i, quan gairebé totes arribin a la zona (cap a la generació 15), prem
          <b> Canvi climàtic</b>. Repeteix-ho amb <b>Cap</b> i amb <b>Moltes</b>.
        </p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        Món de {SELECTION_SIZE} × {SELECTION_SIZE} caselles, {SELECTION_POPULATION} criatures i {SELECTION_STEPS} passos
        per generació; {MAX_GENERATIONS} generacions per prova. La primera generació té gens a l’atzar (4 gens, fins a 6).
        Al final de cada generació tenen descendència les criatures que són dins la zona segura (mètode de selecció
        <i> Inside Reproduction Area</i>). Mutacions: cap; normals, probabilitat {SELECTION_MUTATION.normal.gene.toLocaleString("ca")} per gen;
        moltes, {SELECTION_MUTATION.high.gene.toLocaleString("ca")} per gen. Sense metabolisme: ningú no mor pel camí.
      </p>
      <p>
        Sentits: posició horitzontal i vertical, edat, oscil·lador, atzar i distància a les vores. Accions: moure’s en els
        quatre sentits, a l’atzar o seguir recte. El color de cada criatura surt dels seus gens.
      </p>
      <p>
        Què esperar: amb la zona a l’esquerra o a la dreta, més de la meitat hi arriba en 3 o 4 generacions, i més del 90 %
        poc després. Amb les cantonades, la meitat triga entre 6 i 20 generacions i es queda entre el 50 i el 70 %: per anar a
        la cantonada més propera calen gens que combinin les dues posicions. La zona petita canvia sobretot la
        primera generació (menys hi arriben per atzar).
      </p>
      <p>
        Mutacions: sense elles la població s’adapta igual al principi, perquè la primera generació ja és molt variada (la
        selecció actua sobre la variació que hi ha); amb moltes es queda al voltant del 85 % en lloc del 95 %, perquè part dels
        fills perd el que va heretar. El canvi climàtic mou la zona sense tornar a començar. Just després gairebé cap no
        hi arriba: sense mutacions la població no es recupera (1–2 %) o s’extingeix; amb mutacions normals s’extingeix en més
        de la meitat de les proves i, si no, triga 8–25 generacions; amb moltes es recupera sempre, en 5–10 generacions.
      </p>
      <p>
        Limitacions del model: reproducció asexual, sense competència pel menjar, i la selecció és tot o res al final
        de cada generació.
      </p>
    </>
  ),
};

const CONFIGS: Record<AulaLang, Config> = { es: ES, en: EN, ca: CA };

export default function SelectionApp({ lang = "es" }: { lang?: AulaLang }) {
  return <EvolutionApp config={CONFIGS[lang]} lang={lang} />;
}
