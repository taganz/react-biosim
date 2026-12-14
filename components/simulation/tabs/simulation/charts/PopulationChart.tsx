"use client";

import { useCallback, useMemo, useState } from "react";
import { PopulationSample, populationSampleInterval } from "@/simulation/world/stats/GenerationRegistry";
import LinearGraph, { GraphSeries } from "@/components/global/graphs/LinearGraph";
import useWorldValue from "@/hooks/useWorldValue";
import { GENERA, Genus } from "@/simulation/creature/genus";
import { GENUS_LABELS } from "../../population/genusLabels";
import useStepFormatter, { formatStep } from "./useStepFormatter";

const NO_SAMPLES: PopulationSample[] = [];

const PLANT_COLOR = "green";
const ANIMAL_COLOR = "red";

/** how the population chart splits the creatures */
type SampleView = "plantsAnimals" | "trophic" | "trophicNormalized" | "genus";

const SAMPLE_VIEWS: { value: SampleView; label: string }[] = [
  { value: "trophic", label: "Trophic levels" },
  { value: "trophicNormalized", label: "Trophic levels normalized" },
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
  // filled in by normalized(), which needs the samples
  trophicNormalized: [],
  genus: GENERA.map((genus) => namedSeries(genus === "unknown" ? "unknown" : `${GENUS_LABELS[genus].toLowerCase()}s`, GENUS_COLORS[genus], sumOf(genus))),
};

// the trophic lines, each divided by its own maximum over the run, so their rises and falls compare on one scale
function normalized(samples: PopulationSample[]): NamedSeries[] {
  return SERIES.trophic.map((line) => {
    const max = samples.reduce((top, sample) => Math.max(top, line.count(sample)), 0);
    return { ...line, getter: (sample: PopulationSample) => [sample.step, max > 0 ? line.count(sample) / max : 0] };
  });
}

// The creatures alive, counted every few steps in runs with metabolism
export default function PopulationChart() {
  const isContinuous = useWorldValue((world) => world.generations.isContinuous, false);
  // samples are pushed into the same array, so use their number to trigger graph redraws
  const samples = useWorldValue((world) => world.generationRegistry.populationSamples, NO_SAMPLES);
  const sampleCount = useWorldValue((world) => world.generationRegistry.populationSamples.length, 0);
  const sampleInterval = useWorldValue(
    (world) => populationSampleInterval(world.generations.maxAge, world.stepsPerGen),
    1
  );
  const lastBirths = useWorldValue((world) => world.generations.lastBirths, 0);
  const lastDeaths = useWorldValue((world) => world.generations.lastDeaths, 0);
  const stepsPerGen = useWorldValue((world) => world.stepsPerGen, 1);
  const stepFormatter = useStepFormatter();
  const countFormatter = useCallback((value: number) => Math.round(value).toString(), []);
  const shareFormatter = useCallback((value: number) => `${Math.round(value * 100)}% of max`, []);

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
  // a list rebuilt when the view changes or a sample arrives (the normalized lines need the new maximum)
  const shownSeries = useMemo(
    () => (view === "trophicNormalized" ? normalized(samples) : SERIES[view])
      .filter((line) => line.label !== "unknown" || hasUnknown),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- samples grows in place: sampleCount tracks it
    [view, hasUnknown, samples, sampleCount]
  );

  return (
    <>
      <p className="text-sm">
        {lastSample
          ? <>
              {`At ${formatStep(lastSample.step, stepsPerGen)}: `}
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
      {isContinuous && <p className="text-sm">{`Last generation: ${lastBirths} births and ${lastDeaths} deaths.`}</p>}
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
      <LinearGraph
        data={samples}
        series={shownSeries}
        updateKey={sampleCount}
        preSmooth={false}
        xLabelFormatter={stepFormatter}
        yLabelFormatter={view === "trophicNormalized" ? shareFormatter : countFormatter}
        className="aspect-[2/1] w-full bg-white"
      />
    </>
  );
}
