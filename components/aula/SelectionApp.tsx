"use client";

import {
  measureSelection, SELECTION_DEFAULT_OPTIONS, SELECTION_POPULATION, SELECTION_SIZE, SELECTION_STEPS, selectionOverrides,
  SelectionOptions, SelectionScore, ZONE_COLOR,
} from "@/simulation/aula/evolutionScenarios";
import EvolutionApp, { EvolutionConfig, Message } from "./EvolutionApp";
import { Activity } from "./AulaUi";

/*
/aula/seleccion, "¿Quién sobrevive?": natural selection. Creatures with random genes move about;
at the end of each generation only those in the safe zone have children, which inherit their genes
with the odd mutation. The student picks where the zone is and how big, and watches the share
that reaches it grow from what chance gives to nearly all.
*/

const MAX_GENERATIONS = 40;

const percent = (value: number) => `${Math.round(value)} %`;

const firstAt = (history: readonly (SelectionScore & { generation: number })[], threshold: number) =>
  history.find((point) => point.survivalPercent >= threshold)?.generation;

const config: EvolutionConfig<SelectionOptions, SelectionScore> = {
  path: "/aula/seleccion",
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
  ],
  defaultOptions: SELECTION_DEFAULT_OPTIONS,
  overrides: selectionOverrides,
  measure: measureSelection,
  maxGenerations: MAX_GENERATIONS,
  series: [{ key: "survivalPercent", label: "Criaturas que llegan a la zona segura", color: "#1f8a1f" }],
  chartLabel: "Gráfica del porcentaje de criaturas que llegan a la zona segura en cada generación",
  counters: (last, state) => [
    { label: "Generación", value: String(state.generation) },
    { label: "Llegan a la zona (última)", value: last ? percent(last.survivalPercent) : "…" },
    { label: "Criaturas", value: String(SELECTION_POPULATION) },
  ],
  messages: (state) => {
    const messages: Message[] = [];
    const { history } = state;
    if (history.length > 0) {
      messages.push({
        kind: "info",
        text: <>En la generación 1 ha llegado a la zona segura el <b>{percent(history[0].survivalPercent)}</b>. Sus genes son al azar: las que llegan, llegan por casualidad.</>,
      });
    }
    const half = firstAt(history, 50);
    if (half !== undefined && half > 1) {
      messages.push({ kind: "good", text: <>En la generación <b>{half}</b> ya llega más de la mitad.</> });
    }
    const most = firstAt(history, 90);
    if (most !== undefined && most > 1) {
      messages.push({ kind: "good", text: <>En la generación <b>{most}</b> llegan 9 de cada 10.</> });
    }
    if (state.extinct) {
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
    </>
  ),
  teacher: (
    <>
      <p>
        Mundo de {SELECTION_SIZE} × {SELECTION_SIZE} casillas, {SELECTION_POPULATION} criaturas y {SELECTION_STEPS} pasos
        por generación; {MAX_GENERATIONS} generaciones por prueba. La primera generación tiene genes al azar (4 genes, hasta 6).
        Al final de cada generación tienen descendencia las criaturas que están dentro de la zona segura (método de selección
        <i> Inside Reproduction Area</i>), con mutaciones (probabilidad 0,02 por gen). Sin metabolismo: nadie muere por el camino.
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
        Limitaciones del modelo: reproducción asexual, sin competencia por la comida, y la selección es todo o nada al final
        de cada generación.
      </p>
    </>
  ),
};

export default function SelectionApp() {
  return <EvolutionApp config={config} />;
}
