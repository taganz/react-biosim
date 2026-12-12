"use client";

import {
  MAZE_BEST, MAZE_DEFAULT_OPTIONS, MAZE_POPULATION, MazeBestInfo, MAZE_SIZE, MAZE_STEPS, mazeOverrides, MazeOptions, MazeScore, measureMaze,
  START_COLOR, ZONE_COLOR,
} from "@/simulation/aula/evolutionScenarios";
import EvolutionApp, { EvolutionConfig, Message } from "./EvolutionApp";
import { Activity } from "./AulaUi";

/*
/aula/laberinto, "¿Puede la evolución resolver un laberinto?": creatures born on the left of a maze
with random genes; those that got closest to the exit, counted along the corridors, have children.
Chance alone hardly gets any creature out; selection, generation after generation, gets many out.
The hard maze sometimes gets stuck, which is part of the lesson.
*/

const MAX_GENERATIONS = 100;

const percent = (value: number) => `${Math.round(value)} %`;

type Point = MazeScore & { generation: number };

/** copies of the best creature in the replay */
const COPIES = 15;

const config: EvolutionConfig<MazeOptions, MazeScore, MazeBestInfo> = {
  path: "/aula/laberinto",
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
  defaultOptions: MAZE_DEFAULT_OPTIONS,
  overrides: mazeOverrides,
  measure: measureMaze,
  maxGenerations: MAX_GENERATIONS,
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

export default function MazeApp() {
  return <EvolutionApp config={config} />;
}
