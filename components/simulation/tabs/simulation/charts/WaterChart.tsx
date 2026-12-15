"use client";

import { useCallback, useMemo } from "react";
import useWorldValue from "@/hooks/useWorldValue";
import LinearGraph, { GraphMarker, GraphSeries } from "@/components/global/graphs/LinearGraph";
import { PopulationSample, RainEvent, populationSampleInterval } from "@/simulation/world/stats/GenerationRegistry";
import useStepFormatter, { formatStep } from "./useStepFormatter";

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
  const waterFormatter = useCallback((value: number) => Math.round(value).toString(), []);

  if (!last) {
    return <p className="text-sm">{`No water counts yet: they are taken every ${sampleInterval} steps. Files saved before the water was counted have none.`}</p>;
  }

  return (
    <>
      <p className="text-sm">
        {`At ${formatStep(last.step, stepsPerGen)}: `}
        <span style={{ color: CLOUD_COLOR }}>cloud {Math.round(last.cloud!)}</span>{", "}
        <span style={{ color: CELLS_COLOR }}>cells {Math.round(last.cells!)}</span>{", "}
        <span style={{ color: PLANTS_COLOR }}>plants {Math.round(last.plantWater!)}</span>{", "}
        <span style={{ color: ANIMALS_COLOR }}>animals {Math.round(last.animalWater!)}</span>
        {`. Counted every ${sampleInterval} steps.`}
      </p>
      <p className="text-sm">
        {`It rains a little every step, at most ${(rainPerCell / stepsPerGen).toFixed(3)} per cell`}
        {last.rain !== undefined && `: ${Math.round(last.rain)} in the last ${sampleInterval} steps`}
        {". "}
        {dryStepsTotal > 0
          ? <><span style={{ color: NO_RAIN_COLOR }}>Dashed red</span>{`: the rain fell short in ${dryStepsTotal} steps, because the cloud had too little water; it shared what it had.`}</>
          : "So far the whole rain has fallen in every step."}
        {markers.length > 0 && <>
          {" "}<span style={{ color: CELLS_COLOR }}>Vertical lines</span>
          {rainedBetweenGenerations
            ? `: rains between generations (${markers.length}), as files saved before version 0.7.0 had them.`
            : `: first rains, at the start and after each reset of the water (${markers.length}).`}
          {skipped > 0 && ` ${skipped} of them fell short.`}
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
