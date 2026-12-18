"use client";

import {
  MAZE_BEST, MAZE_DEFAULT_OPTIONS, MAZE_POPULATION, MazeBestInfo, MAZE_SIZE, MAZE_STEPS, mazeOverrides, MazeOptions, MazeScore, measureMaze,
  START_COLOR, ZONE_COLOR,
} from "@/simulation/aula/evolutionScenarios";
import EvolutionApp, { EvolutionConfig, Message } from "./EvolutionApp";
import { Activity } from "./AulaUi";
import type { AulaLang } from "./aulaLang";

/*
/aula/laberinto (and /en/aula/laberinto, /ca/aula/laberinto), "¿Puede la evolución resolver un laberinto?": creatures born on the left of a maze
with random genes; those that got closest to the exit, counted along the corridors, have children.
Chance alone hardly gets any creature out; selection, generation after generation, gets many out.
The hard maze sometimes gets stuck, which is part of the lesson.
*/

const MAX_GENERATIONS = 100;

const percent = (value: number) => `${Math.round(value)} %`;

type Point = MazeScore & { generation: number };

/** copies of the best creature in the replay */
const COPIES = 15;

type Config = EvolutionConfig<MazeOptions, MazeScore, MazeBestInfo>;

/** what does not depend on the language */
const SHARED = {
  path: "/aula/laberinto",
  defaultOptions: MAZE_DEFAULT_OPTIONS,
  overrides: mazeOverrides,
  measure: measureMaze,
  maxGenerations: MAX_GENERATIONS,
} satisfies Partial<Config>;

const ES: Config = {
  ...SHARED,
  title: "¿Puede la evolución resolver un laberinto?",
  intro: (
    <>
      <p>
        Las criaturas nacen a la izquierda (zona <b>amarilla</b>) y la salida está a la derecha (zona <b>verde</b>). Se mueven
        según sus genes, que al principio son al azar. Al final de cada generación tienen descendencia las que más se han
        acercado a la salida, contando el camino por los pasillos.
      </p>
      <p>Elige un laberinto, pulsa <b>Empezar</b> y observa si, con las generaciones, aprenden a salir.</p>
    </>
  ),
  choices: [
    {
      key: "maze",
      title: "🧱 Laberinto",
      help: "Fácil: una pared. Medio: dos paredes. Difícil: dos paredes con pasos estrechos.",
      options: [{ value: "easy", label: "Fácil" }, { value: "medium", label: "Medio" }, { value: "hard", label: "Difícil" }],
    },
  ],
  series: [
    { key: "arrivedPercent", label: "Criaturas que llegan a la salida", color: "#1f8a1f" },
    { key: "averagePercent", label: "Camino recorrido hacia la salida, de media", color: "#2348c4" },
  ],
  chartLabel: "Gráficas del porcentaje de criaturas que llegan a la salida y del camino que recorren de media, en cada generación",
  counters: (last, state) => [
    { label: "Generación", value: String(state.generation) },
    { label: "Llegan a la salida", value: last ? `${last.arrived} de ${MAZE_POPULATION}` : "…" },
    { label: "Camino medio", value: last ? percent(last.averagePercent) : "…" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const history: readonly Point[] = state.history;
    if (history.length > 0) {
      const first = history[0].arrived;
      messages.push({
        kind: "info",
        text: first === 0
          ? <>En la generación 1 no ha salido ninguna criatura. Sus genes son al azar.</>
          : <>En la generación 1 han salido <b>{first}</b> criaturas de {MAZE_POPULATION}, por casualidad: sus genes son al azar.</>,
      });
    }
    const firstOut = history.find((point) => point.arrived > 0)?.generation;
    if (firstOut !== undefined && firstOut > 1) {
      messages.push({ kind: "good", text: <>La primera criatura ha encontrado la salida en la generación <b>{firstOut}</b>.</> });
    }
    const quarter = history.find((point) => point.arrivedPercent >= 25)?.generation;
    if (quarter !== undefined && quarter > 1) {
      messages.push({ kind: "good", text: <>En la generación <b>{quarter}</b> ya sale una de cada cuatro.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>No ha quedado ninguna criatura. Pulsa <b>Preparar otra prueba</b>.</> });
    } else if (state.finished) {
      const out = history.some((point) => point.arrived > 0);
      messages.push(out
        ? { kind: "info", text: <>La prueba ha terminado después de {MAX_GENERATIONS} generaciones.</> }
        : {
          kind: "warning",
          text: <>En {MAX_GENERATIONS} generaciones ninguna ha encontrado la salida: la población se ha quedado atascada.
            Repite la prueba: {options.maze === "hard" ? "en este laberinto pasa a menudo, y " : ""}a veces sale y a veces no.</>,
        });
    } else if (options.maze === "hard" && history.length >= 40 && firstOut === undefined) {
      messages.push({
        kind: "warning",
        text: <>Llevan {history.length} generaciones sin salir. ¿Dónde se quedan las criaturas? Fíjate en la gráfica azul.</>,
      });
    }
    return messages;
  },
  best: {
    rule: MAZE_BEST,
    copies: COPIES,
    describe: (best) => (
      <>
        <p>
          {best.info.arrived
            ? <>Ha llegado a la salida en el paso <b>{best.reachedAt}</b> de {MAZE_STEPS}.</>
            : <>Ha recorrido el <b>{percent(best.info.percent)}</b> del camino hacia la salida.</>}
          {!best.complete && <> Es la mejor hasta ahora: la generación va por el paso {best.step}.</>}
        </p>
        <p className="text-[#444]">
          {best.info.arrived
            ? "De las que han llegado a la salida, es la primera en llegar."
            : "Es la que más se ha acercado a la salida, contando el camino por los pasillos: lo que decide quién tiene descendencia."}
        </p>
      </>
    ),
    replayResult: (score, copies) => score.arrived === copies
      ? <>Han salido <b>todas</b> las copias.</>
      : <>Han salido <b>{score.arrived}</b> de {copies} copias.</>,
  },
  legend: (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: START_COLOR }} aria-hidden />
        Donde nacen
      </span>
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: ZONE_COLOR }} aria-hidden />
        Salida
      </span>
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm bg-[#3c3c3c]" aria-hidden />
        Pared
      </span>
      <span>Cada color de criatura es un tipo de genes.</span>
    </p>
  ),
  activities: (
    <>
      <Activity
        number={1}
        title="¿Se sale por casualidad?"
        questions={[
          "¿Cuántas criaturas salen en la generación 1? ¿Cómo se mueven?",
          "Si todas se movieran siempre al azar, ¿crees que muchas encontrarían la salida?",
        ]}
      >
        <p>Elige el laberinto <b>Fácil</b>, velocidad <b>Lenta</b>, y mira la primera generación.</p>
      </Activity>
      <Activity
        number={2}
        title="La evolución no busca: selecciona"
        questions={[
          "¿Qué pasa con el número de criaturas que salen a lo largo de las generaciones?",
          "Nadie les enseña el camino. ¿Cómo es posible que cada vez salgan más?",
          "¿Por qué no salen todas, aunque haya pasado mucho tiempo?",
        ]}
      >
        <p>Deja que la prueba continúe con la velocidad <b>Rápida</b>.</p>
      </Activity>
      <Activity
        number={3}
        title="Un laberinto con dos paredes"
        questions={[
          "Antes de empezar: ¿tardarán más o menos generaciones en salir? ¿Por qué?",
          "Pon la velocidad Lenta en una generación avanzada. ¿Qué camino siguen? ¿Todas igual?",
          "Pulsa ⏸ Pausa y 👀 Ver a la mejor. ¿Qué camino ha seguido? ¿Lo repiten sus copias?",
        ]}
      >
        <p>Elige el laberinto <b>Medio</b> y empieza de nuevo. La prueba anterior se queda en gris en la gráfica.</p>
      </Activity>
      <Activity
        number={4}
        title="Cuando la evolución se atasca"
        questions={[
          "¿Dónde se quedan muchas criaturas? ¿Por qué ir siempre hacia la derecha no basta?",
          "Repite la prueba dos o tres veces. ¿Sale siempre igual? ¿Qué papel tiene el azar?",
        ]}
      >
        <p>Prueba el laberinto <b>Difícil</b>. Puede que no salga ninguna: eso también es un resultado.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        Mundo de {MAZE_SIZE} × {MAZE_SIZE} casillas, {MAZE_POPULATION} criaturas que nacen en la franja izquierda y{" "}
        {MAZE_STEPS} pasos por generación; {MAX_GENERATIONS} generaciones por prueba. La primera generación tiene genes al azar
        (10 genes, hasta 16, y hasta 3 neuronas internas). Al final de cada generación tiene descendencia el 10 % que más se
        ha acercado a la salida, medido en pasos por los pasillos (método de selección <i>Goal Distance</i>): lo que cuenta
        es lo más cerca que ha estado, no dónde acaba. Mutaciones pequeñas (una cifra hexadecimal de un gen, probabilidad 0,05).
      </p>
      <p>
        Sentidos: posición, edad, oscilador, azar, la dirección del último paso y si tiene algo al lado en cada dirección.
        Acciones: moverse en los cuatro sentidos, al azar o seguir recto.
      </p>
      <p>
        Qué esperar (ajustado con 6 semillas): en el fácil salen unas pocas criaturas por azar en la generación 1 y la mitad o
        más hacia la generación 25. En el medio, las primeras salen antes de la generación 20 y, hacia la 50, sale entre una
        quinta parte y la mitad. En el difícil, en cerca de la mitad de las pruebas la población se queda atascada delante de
        la segunda pared: las criaturas que van hacia abajo y a la derecha pasan la primera pared y no saben volver a subir.
        Es un óptimo local, y un buen tema para la puesta en común.
      </p>
      <p>
        Limitaciones del modelo: reproducción asexual; las criaturas no ven el laberinto ni recuerdan nada, sus genes fijan
        cómo reaccionan a lo que notan; y la selección la hace una regla, no el ambiente.
      </p>
    </>
  ),
};

const EN: Config = {
  ...SHARED,
  title: "Can evolution solve a maze?",
  intro: (
    <>
      <p>
        The creatures are born on the left (<b>yellow</b> zone) and the exit is on the right (<b>green</b> zone). They move
        according to their genes, which are random at first. At the end of each generation, those that got closest to the
        exit have offspring, counting the way along the corridors.
      </p>
      <p>Choose a maze, press <b>Start</b> and watch whether, over the generations, they learn to get out.</p>
    </>
  ),
  choices: [
    {
      key: "maze",
      title: "🧱 Maze",
      help: "Easy: one wall. Medium: two walls. Hard: two walls with narrow gaps.",
      options: [{ value: "easy", label: "Easy" }, { value: "medium", label: "Medium" }, { value: "hard", label: "Hard" }],
    },
  ],
  series: [
    { key: "arrivedPercent", label: "Creatures that reach the exit", color: "#1f8a1f" },
    { key: "averagePercent", label: "Way covered towards the exit, on average", color: "#2348c4" },
  ],
  chartLabel: "Charts of the percentage of creatures that reach the exit and of the way they cover on average, in each generation",
  counters: (last, state) => [
    { label: "Generation", value: String(state.generation) },
    { label: "Reach the exit", value: last ? `${last.arrived} of ${MAZE_POPULATION}` : "…" },
    { label: "Average way", value: last ? percent(last.averagePercent) : "…" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const history: readonly Point[] = state.history;
    if (history.length > 0) {
      const first = history[0].arrived;
      messages.push({
        kind: "info",
        text: first === 0
          ? <>In generation 1 no creature got out. Their genes are random.</>
          : <>In generation 1, <b>{first}</b> creatures out of {MAZE_POPULATION} got out, by chance: their genes are random.</>,
      });
    }
    const firstOut = history.find((point) => point.arrived > 0)?.generation;
    if (firstOut !== undefined && firstOut > 1) {
      messages.push({ kind: "good", text: <>The first creature found the exit in generation <b>{firstOut}</b>.</> });
    }
    const quarter = history.find((point) => point.arrivedPercent >= 25)?.generation;
    if (quarter !== undefined && quarter > 1) {
      messages.push({ kind: "good", text: <>By generation <b>{quarter}</b>, one in four gets out.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>No creature is left. Press <b>Set up another test</b>.</> });
    } else if (state.finished) {
      const out = history.some((point) => point.arrived > 0);
      messages.push(out
        ? { kind: "info", text: <>The test has ended after {MAX_GENERATIONS} generations.</> }
        : {
          kind: "warning",
          text: <>In {MAX_GENERATIONS} generations none found the exit: the population got stuck.
            Repeat the test: {options.maze === "hard" ? "in this maze it happens often, and " : ""}sometimes they get out and sometimes they do not.</>,
        });
    } else if (options.maze === "hard" && history.length >= 40 && firstOut === undefined) {
      messages.push({
        kind: "warning",
        text: <>{history.length} generations without getting out. Where do the creatures get stuck? Look at the blue chart.</>,
      });
    }
    return messages;
  },
  best: {
    rule: MAZE_BEST,
    copies: COPIES,
    describe: (best) => (
      <>
        <p>
          {best.info.arrived
            ? <>It reached the exit at step <b>{best.reachedAt}</b> of {MAZE_STEPS}.</>
            : <>It covered <b>{percent(best.info.percent)}</b> of the way to the exit.</>}
          {!best.complete && <> It is the best so far: the generation is at step {best.step}.</>}
        </p>
        <p className="text-[#444]">
          {best.info.arrived
            ? "Of those that reached the exit, it is the first to get there."
            : "It is the one that got closest to the exit, counting the way along the corridors: what decides who has offspring."}
        </p>
      </>
    ),
    replayResult: (score, copies) => score.arrived === copies
      ? <><b>All</b> the copies got out.</>
      : <><b>{score.arrived}</b> of {copies} copies got out.</>,
  },
  legend: (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: START_COLOR }} aria-hidden />
        Where they are born
      </span>
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: ZONE_COLOR }} aria-hidden />
        Exit
      </span>
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm bg-[#3c3c3c]" aria-hidden />
        Wall
      </span>
      <span>Each creature colour is a type of genes.</span>
    </p>
  ),
  activities: (
    <>
      <Activity
        number={1}
        title="Do they get out by chance?"
        questions={[
          "How many creatures get out in generation 1? How do they move?",
          "If they all moved at random all the time, do you think many would find the exit?",
        ]}
      >
        <p>Choose the <b>Easy</b> maze, <b>Slow</b> speed, and watch the first generation.</p>
      </Activity>
      <Activity
        number={2}
        title="Evolution does not search: it selects"
        questions={[
          "What happens to the number of creatures that get out over the generations?",
          "Nobody shows them the way. How is it possible that more and more get out?",
          "Why do they not all get out, even after a long time?",
        ]}
      >
        <p>Let the test carry on at <b>Fast</b> speed.</p>
      </Activity>
      <Activity
        number={3}
        title="A maze with two walls"
        questions={[
          "Before starting: will it take more or fewer generations to get out? Why?",
          "Set the speed to Slow in a later generation. What path do they follow? All the same one?",
          "Press ⏸ Pause and 👀 See the best one. What path did it follow? Do its copies repeat it?",
        ]}
      >
        <p>Choose the <b>Medium</b> maze and start again. The previous test stays in grey on the chart.</p>
      </Activity>
      <Activity
        number={4}
        title="When evolution gets stuck"
        questions={[
          "Where do many creatures get stuck? Why is always going right not enough?",
          "Repeat the test two or three times. Does it always turn out the same? What role does chance play?",
        ]}
      >
        <p>Try the <b>Hard</b> maze. Maybe none get out: that is a result too.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        A world of {MAZE_SIZE} × {MAZE_SIZE} cells, {MAZE_POPULATION} creatures born in the left strip and{" "}
        {MAZE_STEPS} steps per generation; {MAX_GENERATIONS} generations per test. The first generation has random genes
        (10 genes, up to 16, and up to 3 inner neurons). At the end of each generation, the 10 % that got closest to the exit
        have offspring, measured in steps along the corridors (selection method <i>Goal Distance</i>): what counts is the
        closest it ever got, not where it ends. Small mutations (one hexadecimal digit of a gene, probability 0.05).
      </p>
      <p>
        Senses: position, age, oscillator, random, the direction of the last step and whether there is something next to it
        in each direction. Actions: move in the four directions, at random or straight on.
      </p>
      <p>
        What to expect (tuned with 6 seeds): in the easy maze a few creatures get out by chance in generation 1, and half or
        more by around generation 25. In the medium one, the first get out before generation 20 and, by around generation 50,
        between a fifth and a half get out. In the hard one, in about half of the tests the population gets stuck in front of
        the second wall: the creatures that go down and right pass the first wall and cannot go back up. It is a local
        optimum, and a good topic for the class discussion.
      </p>
      <p>
        Limitations of the model: asexual reproduction; the creatures do not see the maze or remember anything, their genes
        set how they react to what they sense; and selection is done by a rule, not by the environment.
      </p>
    </>
  ),
};

const CA: Config = {
  ...SHARED,
  title: "Pot l'evolució resoldre un laberint?",
  intro: (
    <>
      <p>
        Les criatures neixen a l’esquerra (zona <b>groga</b>) i la sortida és a la dreta (zona <b>verda</b>). Es mouen
        segons els seus gens, que al principi són a l’atzar. Al final de cada generació tenen descendència les que més s’han
        acostat a la sortida, comptant el camí pels passadissos.
      </p>
      <p>Tria un laberint, prem <b>Comença</b> i observa si, amb les generacions, aprenen a sortir.</p>
    </>
  ),
  choices: [
    {
      key: "maze",
      title: "🧱 Laberint",
      help: "Fàcil: una paret. Mitjà: dues parets. Difícil: dues parets amb passos estrets.",
      options: [{ value: "easy", label: "Fàcil" }, { value: "medium", label: "Mitjà" }, { value: "hard", label: "Difícil" }],
    },
  ],
  series: [
    { key: "arrivedPercent", label: "Criatures que arriben a la sortida", color: "#1f8a1f" },
    { key: "averagePercent", label: "Camí recorregut cap a la sortida, de mitjana", color: "#2348c4" },
  ],
  chartLabel: "Gràfiques del percentatge de criatures que arriben a la sortida i del camí que recorren de mitjana, a cada generació",
  counters: (last, state) => [
    { label: "Generació", value: String(state.generation) },
    { label: "Arriben a la sortida", value: last ? `${last.arrived} de ${MAZE_POPULATION}` : "…" },
    { label: "Camí mitjà", value: last ? percent(last.averagePercent) : "…" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const history: readonly Point[] = state.history;
    if (history.length > 0) {
      const first = history[0].arrived;
      messages.push({
        kind: "info",
        text: first === 0
          ? <>A la generació 1 no n’ha sortit cap criatura. Els seus gens són a l’atzar.</>
          : <>A la generació 1 n’han sortit <b>{first}</b> criatures de {MAZE_POPULATION}, per casualitat: els seus gens són a l’atzar.</>,
      });
    }
    const firstOut = history.find((point) => point.arrived > 0)?.generation;
    if (firstOut !== undefined && firstOut > 1) {
      messages.push({ kind: "good", text: <>La primera criatura ha trobat la sortida a la generació <b>{firstOut}</b>.</> });
    }
    const quarter = history.find((point) => point.arrivedPercent >= 25)?.generation;
    if (quarter !== undefined && quarter > 1) {
      messages.push({ kind: "good", text: <>A la generació <b>{quarter}</b> ja en surt una de cada quatre.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>No ha quedat cap criatura. Prem <b>Prepara una altra prova</b>.</> });
    } else if (state.finished) {
      const out = history.some((point) => point.arrived > 0);
      messages.push(out
        ? { kind: "info", text: <>La prova ha acabat després de {MAX_GENERATIONS} generacions.</> }
        : {
          kind: "warning",
          text: <>En {MAX_GENERATIONS} generacions cap no ha trobat la sortida: la població s’ha quedat encallada.
            Repeteix la prova: {options.maze === "hard" ? "en aquest laberint passa sovint, i " : ""}de vegades en surten i de vegades no.</>,
        });
    } else if (options.maze === "hard" && history.length >= 40 && firstOut === undefined) {
      messages.push({
        kind: "warning",
        text: <>Porten {history.length} generacions sense sortir. On es queden les criatures? Fixa’t en la gràfica blava.</>,
      });
    }
    return messages;
  },
  best: {
    rule: MAZE_BEST,
    copies: COPIES,
    describe: (best) => (
      <>
        <p>
          {best.info.arrived
            ? <>Ha arribat a la sortida al pas <b>{best.reachedAt}</b> de {MAZE_STEPS}.</>
            : <>Ha recorregut el <b>{percent(best.info.percent)}</b> del camí cap a la sortida.</>}
          {!best.complete && <> És la millor fins ara: la generació va pel pas {best.step}.</>}
        </p>
        <p className="text-[#444]">
          {best.info.arrived
            ? "De les que han arribat a la sortida, és la primera a arribar-hi."
            : "És la que més s'ha acostat a la sortida, comptant el camí pels passadissos: el que decideix qui té descendència."}
        </p>
      </>
    ),
    replayResult: (score, copies) => score.arrived === copies
      ? <>N’han sortit <b>totes</b> les còpies.</>
      : <>N’han sortit <b>{score.arrived}</b> de {copies} còpies.</>,
  },
  legend: (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: START_COLOR }} aria-hidden />
        On neixen
      </span>
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: ZONE_COLOR }} aria-hidden />
        Sortida
      </span>
      <span className="flex items-center gap-2">
        <span className="inline-block h-3 w-5 rounded-sm bg-[#3c3c3c]" aria-hidden />
        Paret
      </span>
      <span>Cada color de criatura és un tipus de gens.</span>
    </p>
  ),
  activities: (
    <>
      <Activity
        number={1}
        title="Se surt per casualitat?"
        questions={[
          "Quantes criatures surten a la generació 1? Com es mouen?",
          "Si totes es moguessin sempre a l'atzar, creus que moltes trobarien la sortida?",
        ]}
      >
        <p>Tria el laberint <b>Fàcil</b>, velocitat <b>Lenta</b>, i mira la primera generació.</p>
      </Activity>
      <Activity
        number={2}
        title="L'evolució no busca: selecciona"
        questions={[
          "Què passa amb el nombre de criatures que surten al llarg de les generacions?",
          "Ningú no els ensenya el camí. Com és possible que cada vegada en surtin més?",
          "Per què no en surten totes, encara que hagi passat molt de temps?",
        ]}
      >
        <p>Deixa que la prova continuï amb la velocitat <b>Ràpida</b>.</p>
      </Activity>
      <Activity
        number={3}
        title="Un laberint amb dues parets"
        questions={[
          "Abans de començar: trigaran més o menys generacions a sortir? Per què?",
          "Posa la velocitat Lenta en una generació avançada. Quin camí segueixen? Totes igual?",
          "Prem ⏸ Pausa i 👀 Mira la millor. Quin camí ha seguit? El repeteixen les seves còpies?",
        ]}
      >
        <p>Tria el laberint <b>Mitjà</b> i torna a començar. La prova anterior es queda en gris a la gràfica.</p>
      </Activity>
      <Activity
        number={4}
        title="Quan l'evolució s'encalla"
        questions={[
          "On es queden moltes criatures? Per què anar sempre cap a la dreta no n'hi ha prou?",
          "Repeteix la prova dues o tres vegades. Surt sempre igual? Quin paper té l'atzar?",
        ]}
      >
        <p>Prova el laberint <b>Difícil</b>. Potser no en surt cap: això també és un resultat.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        Món de {MAZE_SIZE} × {MAZE_SIZE} caselles, {MAZE_POPULATION} criatures que neixen a la franja esquerra i{" "}
        {MAZE_STEPS} passos per generació; {MAX_GENERATIONS} generacions per prova. La primera generació té gens a l’atzar
        (10 gens, fins a 16, i fins a 3 neurones internes). Al final de cada generació té descendència el 10 % que més s’ha
        acostat a la sortida, mesurat en passos pels passadissos (mètode de selecció <i>Goal Distance</i>): el que compta
        és el més a prop que ha estat, no on acaba. Mutacions petites (una xifra hexadecimal d’un gen, probabilitat 0,05).
      </p>
      <p>
        Sentits: posició, edat, oscil·lador, atzar, la direcció de l’últim pas i si té alguna cosa al costat en cada direcció.
        Accions: moure’s en els quatre sentits, a l’atzar o seguir recte.
      </p>
      <p>
        Què esperar (ajustat amb 6 llavors): en el fàcil en surten unes poques criatures per atzar a la generació 1 i la meitat o
        més cap a la generació 25. En el mitjà, les primeres surten abans de la generació 20 i, cap a la 50, en surt entre una
        cinquena part i la meitat. En el difícil, en prop de la meitat de les proves la població es queda encallada davant de
        la segona paret: les criatures que van cap avall i a la dreta passen la primera paret i no saben tornar a pujar.
        És un òptim local, i un bon tema per a la posada en comú.
      </p>
      <p>
        Limitacions del model: reproducció asexual; les criatures no veuen el laberint ni recorden res, els seus gens fixen
        com reaccionen al que noten; i la selecció la fa una regla, no l’ambient.
      </p>
    </>
  ),
};

const CONFIGS: Record<AulaLang, Config> = { es: ES, en: EN, ca: CA };

export default function MazeApp({ lang = "es" }: { lang?: AulaLang }) {
  return <EvolutionApp config={CONFIGS[lang]} lang={lang} />;
}
