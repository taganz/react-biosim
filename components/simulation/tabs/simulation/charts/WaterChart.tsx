"use client";

import { useCallback, useMemo } from "react";
import useWorldValue from "@/hooks/useWorldValue";
import LinearGraph, { GraphMarker, GraphSeries } from "@/components/global/graphs/LinearGraph";
import { PopulationSample, RainEvent, populationSampleInterval } from "@/simulation/world/stats/GenerationRegistry";
import useStepFormatter, { formatStep } from "./useStepFormatter";
import { useT } from "@/components/i18n/useLang";

const NO_SAMPLES: PopulationSample[] = [];
const NO_RAINS: RainEvent[] = [];

// the colours of the chart and of the names above it
const CLOUD_COLOR = "#7a8aa0";
const CELLS_COLOR = "#2a78d6";
const PLANTS_COLOR = "green";
const ANIMALS_COLOR = "red";
// a first rain, and a rain that fell short because the cloud had too little water
const RAIN_COLOR = "rgba(42, 120, 214, 0.45)";
const NO_RAIN_COLOR = "rgba(200, 40, 40, 0.6)";

const waterSeries: GraphSeries[] = [
  { getter: (sample: PopulationSample) => [sample.step, sample.cloud!], color: CLOUD_COLOR },
  { getter: (sample: PopulationSample) => [sample.step, sample.cells!], color: CELLS_COLOR },
  { getter: (sample: PopulationSample) => [sample.step, sample.plantWater!], color: PLANTS_COLOR },
  { getter: (sample: PopulationSample) => [sample.step, sample.animalWater!], color: ANIMALS_COLOR },
];

// The water in the cloud, the cells, the plants and the animals, counted every few steps in runs with metabolism
export default function WaterChart() {
  // samples are pushed into the same array, so use their number to trigger graph redraws
  const samples = useWorldValue((world) => world.generationRegistry.populationSamples, NO_SAMPLES);
  const sampleCount = useWorldValue((world) => world.generationRegistry.populationSamples.length, 0);
  const stepsPerGen = useWorldValue((world) => world.stepsPerGen, 1);
  const sampleInterval = useWorldValue(
    (world) => populationSampleInterval(world.generations.maxAge, world.stepsPerGen),
    1
  );
  // samples of files saved before the water was sampled have none
  const waterSamples = useMemo(
    () => (sampleCount >= 0 ? samples.filter((sample) => sample.cloud !== undefined) : NO_SAMPLES),
    [samples, sampleCount]
  );
  // the first rains: at the start, and after each reset of the water. The rain falls a little every step
  const rains = useWorldValue((world) => world.generationRegistry.rainEvents, NO_RAINS);
  const rainCount = useWorldValue((world) => world.generationRegistry.rainEvents.length, 0);
  const rainPerCell = useWorldValue((world) => world.worldWater.waterData.waterRainMaxPerCell, 0);
  const markers = useMemo<GraphMarker[]>(
    () => rains.slice(0, rainCount).map((rain) =>
      rain.skipped ? { x: rain.step, color: NO_RAIN_COLOR, dashed: true } : { x: rain.step, color: RAIN_COLOR }),
    [rains, rainCount]
  );
  const skipped = markers.filter((marker) => marker.dashed).length;
  // a mark at each sample with steps whose rain fell short
  const dryMarkers = useMemo<GraphMarker[]>(
    () => waterSamples.filter((sample) => (sample.noRainSteps ?? 0) > 0)
      .map((sample) => ({ x: sample.step, color: NO_RAIN_COLOR, dashed: true })),
    [waterSamples]
  );
  const dryStepsTotal = waterSamples.reduce((total, sample) => total + (sample.noRainSteps ?? 0), 0);
  const allMarkers = useMemo(() => [...markers, ...dryMarkers], [markers, dryMarkers]);
  // generational runs of files saved before 0.7.0 rained between generations, and their samples have no rain
  const rainedBetweenGenerations = waterSamples.some((sample) => sample.rain === undefined);
  const last = waterSamples.length > 0 ? waterSamples[waterSamples.length - 1] : undefined;

  const stepFormatter = useStepFormatter();
  const t = useT();
  const waterFormatter = useCallback((value: number) => Math.round(value).toString(), []);

  if (!last) {
    return <p className="text-sm">{t({ en: "No water counts yet: they are taken every {n} steps. Files saved before the water was counted have none.", es: "Aún no hay recuentos de agua: se toman cada {n} pasos. Los archivos guardados antes de que se contara el agua no tienen.", ca: "Encara no hi ha recomptes d'aigua: es prenen cada {n} passos. Els fitxers desats abans que es comptés l'aigua no en tenen." }, { n: sampleInterval })}</p>;
  }

  return (
    <>
      <p className="text-sm">
        {t({ en: "At {step}: ", es: "En {step}: ", ca: "A {step}: " }, { step: formatStep(last.step, stepsPerGen, t) })}
        <span style={{ color: CLOUD_COLOR }}>{t({ en: "cloud", es: "nube", ca: "núvol" })} {Math.round(last.cloud!)}</span>{", "}
        <span style={{ color: CELLS_COLOR }}>{t({ en: "cells", es: "celdas", ca: "cel·les" })} {Math.round(last.cells!)}</span>{", "}
        <span style={{ color: PLANTS_COLOR }}>{t({ en: "plants", es: "plantas", ca: "plantes" })} {Math.round(last.plantWater!)}</span>{", "}
        <span style={{ color: ANIMALS_COLOR }}>{t({ en: "animals", es: "animales", ca: "animals" })} {Math.round(last.animalWater!)}</span>
        {t({ en: ". Counted every {n} steps.", es: ". Contados cada {n} pasos.", ca: ". Comptats cada {n} passos." }, { n: sampleInterval })}
      </p>
      <p className="text-sm">
        {t({ en: "It rains a little every step, at most {rain} per cell", es: "Llueve un poco en cada paso, como mucho {rain} por celda", ca: "Plou una mica a cada pas, com a màxim {rain} per cel·la" }, { rain: (rainPerCell / stepsPerGen).toFixed(3) })}
        {last.rain !== undefined && t({ en: ": {rain} in the last {n} steps", es: ": {rain} en los últimos {n} pasos", ca: ": {rain} en els últims {n} passos" }, { rain: Math.round(last.rain), n: sampleInterval })}
        {". "}
        {dryStepsTotal > 0
          ? <><span style={{ color: NO_RAIN_COLOR }}>{t({ en: "Dashed red", es: "Rojo discontinuo", ca: "Vermell discontinu" })}</span>{t({ en: ": the rain fell short in {n} steps, because the cloud had too little water; it shared what it had.", es: ": la lluvia no ha llegado entera en {n} pasos, porque la nube tenía muy poca agua; ha repartido la que tenía.", ca: ": la pluja no ha arribat sencera en {n} passos, perquè el núvol tenia molt poca aigua; ha repartit la que tenia." }, { n: dryStepsTotal })}</>
          : t({ en: "So far the whole rain has fallen in every step.", es: "Hasta ahora ha caído toda la lluvia en cada paso.", ca: "Fins ara ha caigut tota la pluja a cada pas." })}
        {markers.length > 0 && <>
          {" "}<span style={{ color: CELLS_COLOR }}>{t({ en: "Vertical lines", es: "Líneas verticales", ca: "Línies verticals" })}</span>
          {rainedBetweenGenerations
            ? t({ en: ": rains between generations ({n}), as files saved before version 0.7.0 had them.", es: ": lluvias entre generaciones ({n}), como las tenían los archivos guardados antes de la versión 0.7.0.", ca: ": pluges entre generacions ({n}), com les tenien els fitxers desats abans de la versió 0.7.0." }, { n: markers.length })
            : t({ en: ": first rains, at the start and after each reset of the water ({n}).", es: ": primeras lluvias, al principio y después de cada reinicio del agua ({n}).", ca: ": primeres pluges, al principi i després de cada reinici de l'aigua ({n})." }, { n: markers.length })}
          {skipped > 0 && " " + t({ en: "{n} of them fell short.", es: "{n} de ellas no llegaron enteras.", ca: "{n} d'elles no van arribar senceres." }, { n: skipped })}
        </>}
      </p>
      <LinearGraph
        data={waterSamples}
        series={waterSeries}
        markers={allMarkers}
        updateKey={waterSamples.length + rainCount}
        preSmooth={false}
        xLabelFormatter={stepFormatter}
        yLabelFormatter={waterFormatter}
        className="aspect-[2/1] w-full bg-white"
      />
    </>
  );
}
