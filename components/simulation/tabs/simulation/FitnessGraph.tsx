"use client";

import { useCallback, useMemo, useState } from "react";
import {
  PopulationSample,
  SingleGeneration,
  populationSampleInterval,
} from "@/simulation/world/stats/GenerationRegistry";
import LinearGraph, { GraphSeries } from "@/components/global/graphs/LinearGraph";
import RunTimes from "./RunTimes";
import useWorldValue from "@/hooks/useWorldValue";
import CollapsibleSection from "../CollapsibleSection";
import { GENERA, Genus } from "@/simulation/creature/genus";
import { GENUS_LABELS } from "../population/genusLabels";

const NO_GENERATIONS: SingleGeneration[] = [];
const NO_SAMPLES: PopulationSample[] = [];

function getter(data: SingleGeneration): [number, number] {
  return [data.generation, data.maxFitnessValue];
}

const PLANT_COLOR = "green";
const ANIMAL_COLOR = "red";

/** how the population chart of runs with metabolism splits the creatures */
type SampleView = "plantsAnimals" | "trophic" | "genus";

const SAMPLE_VIEWS: { value: SampleView; label: string }[] = [
  { value: "trophic", label: "Trophic levels" },
  { value: "plantsAnimals", label: "Plants and animals" },
  { value: "genus", label: "Genus" },
];

/** a line of the chart, with its name for the counts above it */
type NamedSeries = GraphSeries & { label: string; count: (sample: PopulationSample) => number };

const genusCount = (sample: PopulationSample, genus: Genus) => sample.genera?.[GENERA.indexOf(genus)] ?? 0;
const sumOf = (...genera: Genus[]) => (sample: PopulationSample) =>
  genera.reduce((sum, genus) => sum + genusCount(sample, genus), 0);

const countUnknown = sumOf("unknown");

function namedSeries(label: string, color: string, count: (sample: PopulationSample) => number): NamedSeries {
  return { label, color, count, getter: (sample: PopulationSample) => [sample.step, count(sample)] };
}

// the colours of the Genus phenotype mode (GENUS_SHADES), and grey for unknown
const GENUS_COLORS: Record<Genus, string> = {
  plant: "hsl(122, 70%, 35%)",
  animal_small_still: "hsl(32, 90%, 50%)",
  animal_small_mobile: "hsl(220, 80%, 50%)",
  animal_large_still: "hsl(285, 65%, 50%)",
  animal_large_mobile: "hsl(358, 80%, 48%)",
  unknown: "hsl(0, 0%, 55%)",
};

const SERIES: Record<SampleView, NamedSeries[]> = {
  // every creature that is not a plant is an animal here, unknown ones too
  plantsAnimals: [
    namedSeries("plants", PLANT_COLOR, (sample) => sample.plants),
    namedSeries("animals", ANIMAL_COLOR, (sample) => sample.animals),
  ],
  trophic: [
    namedSeries("plants", GENUS_COLORS.plant, sumOf("plant")),
    namedSeries("small animals", GENUS_COLORS.animal_small_mobile, sumOf("animal_small_still", "animal_small_mobile")),
    namedSeries("large animals", GENUS_COLORS.animal_large_mobile, sumOf("animal_large_still", "animal_large_mobile")),
    namedSeries("unknown", GENUS_COLORS.unknown, sumOf("unknown")),
  ],
  genus: GENERA.map((genus) => namedSeries(genus === "unknown" ? "unknown" : `${GENUS_LABELS[genus].toLowerCase()}s`, GENUS_COLORS[genus], sumOf(genus))),
};

// Fitness per generation (the survival rate, for Inside Reproduction Area), in a collapsible section
export default function FitnessGraph() {
  // generationRegistry is replaced on restart, so read it through the hook instead of caching it
  const data = useWorldValue((world) => world.generationRegistry.generations, NO_GENERATIONS);
  // generations are pushed into the same array, so use the generation number to trigger graph redraws
  const currentGen = useWorldValue((world) => world.currentGen, 0);
  const isContinuous = useWorldValue((world) => world.generations.isContinuous, false);
  // continuous runs have no selection method: the plotted value is the population
  const fitnessValueName = useWorldValue(
    (world) => world.generations.isContinuous
      ? "Population"
      : world.generations.selectionMethod.fitnessValueName,
    ""
  );
  // runs with metabolism count the creatures every few steps: continuous runs show only those counts,
  // generational runs show them below the fitness chart
  const metabolismEnabled = useWorldValue((world) => world.generations.metabolismEnabled, false);
  const showsOnlySamples = isContinuous && metabolismEnabled;
  // samples are pushed into the same array, so use their number to trigger graph redraws
  const samples = useWorldValue((world) => world.generationRegistry.populationSamples, NO_SAMPLES);
  const sampleCount = useWorldValue((world) => world.generationRegistry.populationSamples.length, 0);
  const sampleInterval = useWorldValue(
    (world) => populationSampleInterval(world.generations.maxAge, world.stepsPerGen),
    1
  );
  const stepsPerGen = useWorldValue((world) => world.stepsPerGen, 1);
  const lastBirths = useWorldValue((world) => world.generations.lastBirths, 0);
  const lastDeaths = useWorldValue((world) => world.generations.lastDeaths, 0);
  const lastFitnessMaxValue = useWorldValue(
    (world) => world.generations.lastFitnessMaxValue,
    0
  );

  const maxFitnessFormatter = useCallback(
    (value: number) => {
      return ((value ).toFixed(1).toString());
    },
    []
  );

  const generationFormatter = useCallback((value: number) => {
    return "Generation #" + Math.round(value).toString();
  }, []);

  const countFormatter = useCallback((value: number) => Math.round(value).toString(), []);

  const stepFormatter = useCallback(
    (value: number) => {
      const step = Math.round(value);
      return `Step ${step} (generation #${Math.floor((step - 1) / stepsPerGen) + 1})`;
    },
    [stepsPerGen]
  );

  const lastSample = sampleCount > 0 ? samples[sampleCount - 1] : undefined;
  // a viewer option, not saved: files saved before the genera were counted only have plants and animals
  const [sampleView, setSampleView] = useState<SampleView>("trophic");
  const hasGenera = lastSample?.genera !== undefined;
  const view: SampleView = hasGenera ? sampleView : "plantsAnimals";
  // the unknown line only when there have been unknown creatures, so it does not clutter the legend
  const hasUnknown = useMemo(
    () => view !== "plantsAnimals" && samples.some((sample) => countUnknown(sample) > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- samples grows in place: sampleCount tracks it
    [view, samples, sampleCount]
  );
  // a stable list, so the chart only redraws when it changes or a sample arrives
  const shownSeries = useMemo(
    () => SERIES[view].filter((line) => line.label !== "unknown" || hasUnknown),
    [view, hasUnknown]
  );

  const samplesSummary = (
    <>
      <p>
        {lastSample
          ? <>
              {"At step " + lastSample.step + ": "}
              {shownSeries.map((line, i) => (
                <span key={line.label}>
                  {i > 0 && ", "}
                  <span style={{ color: line.color }}>{line.count(lastSample)} {line.label}</span>
                </span>
              ))}
              {`. Counted every ${sampleInterval} steps.`}
            </>
          : `Plants and animals are counted every ${sampleInterval} steps.`}
      </p>
      {isContinuous && <p>{`Last generation: ${lastBirths} births and ${lastDeaths} deaths.`}</p>}
      {hasGenera && (
        <div className="flex items-center gap-2">
          <label htmlFor="population-chart-view" className="text-sm">Show</label>
          <select
            id="population-chart-view"
            value={view}
            onChange={(e) => setSampleView(e.target.value as SampleView)}
            className="min-w-0 bg-grey-mid p-1 text-sm"
          >
            {SAMPLE_VIEWS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      )}
    </>
  );

  const samplesChart = (
    <LinearGraph
      data={samples}
      series={shownSeries}
      updateKey={sampleCount}
      preSmooth={false}
      xLabelFormatter={stepFormatter}
      yLabelFormatter={countFormatter}
      className="aspect-[2/1] w-full bg-white"
    />
  );

  return (
    // open at first: it is the quickest way to see whether the population is evolving
    <CollapsibleSection title={fitnessValueName} defaultOpen>
      {showsOnlySamples ? (
        <>
          {samplesSummary}
          {samplesChart}
        </>
      ) : (
        <>
          {isContinuous ? (
            <p>{`At the end of the last generation: ${lastFitnessMaxValue} creatures, ${lastBirths} births and ${lastDeaths} deaths during it.`}</p>
          ) : (
            <p>
              Last generation: <b>{currentGen > 1 ? maxFitnessFormatter(lastFitnessMaxValue) : "-"}</b>
            </p>
          )}
          <p className="text-xs">
            {`Horizontal axis: generation. Vertical axis: ${isContinuous ? "creatures alive at the end of the generation" : fitnessValueName}. Hover the chart to read a generation, and scroll on it to zoom.`}
          </p>
          <LinearGraph
            data={data}
            getter={getter}
            updateKey={currentGen}
            preSmooth={true}
            preSmoothSamples={10}
            preSmoothRadius={1}
            postSmooth={true}
            postSmoothness={2}
            xLabelFormatter={generationFormatter}
            yLabelFormatter={maxFitnessFormatter}
            className="aspect-[2/1] w-full bg-white"
          />
          {metabolismEnabled && (
            <>
              <h4 className="mt-2 font-bold">Population</h4>
              {samplesSummary}
              {samplesChart}
            </>
          )}
        </>
      )}
      <RunTimes />
    </CollapsibleSection>
  );
}
