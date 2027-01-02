"use client";

import { useCallback, useMemo, useState } from "react";
import { PopulationSample, populationSampleInterval } from "@/simulation/world/stats/GenerationRegistry";
import LinearGraph from "@/components/global/graphs/LinearGraph";
import useWorldValue from "@/hooks/useWorldValue";
import { GENERA } from "@/simulation/creature/genus";
import { GENUS_PLURALS } from "../../population/genusLabels";
import { GENUS_COLORS, NamedSeries, PLANTS_ANIMALS_SERIES, TROPHIC_SERIES, UNKNOWN, countUnknown, namedSeries, sumOf } from "./populationSeries";
import useStepFormatter, { formatStep } from "./useStepFormatter";
import { Translate, useT } from "@/components/i18n/useLang";
import { Words } from "@/components/i18n/lang";

const NO_SAMPLES: PopulationSample[] = [];

/** how the population chart splits the creatures */
type SampleView = "plantsAnimals" | "trophic" | "trophicNormalized" | "genus";

const SAMPLE_VIEWS: { value: SampleView; label: Words }[] = [
  { value: "trophic", label: { en: "Trophic levels", es: "Niveles tróficos", ca: "Nivells tròfics" } },
  { value: "trophicNormalized", label: { en: "Trophic levels normalized", es: "Niveles tróficos normalizados", ca: "Nivells tròfics normalitzats" } },
  { value: "plantsAnimals", label: { en: "Plants and animals", es: "Plantas y animales", ca: "Plantes i animals" } },
  { value: "genus", label: { en: "Genus", es: "Género", ca: "Gènere" } },
];

const SERIES: Record<SampleView, NamedSeries[]> = {
  // every creature that is not a plant is an animal here, unknown ones too
  plantsAnimals: PLANTS_ANIMALS_SERIES,
  trophic: TROPHIC_SERIES,
  // filled in by normalized(), which needs the samples
  trophicNormalized: [],
  genus: GENERA.map((genus) => namedSeries(genus, genus === "unknown" ? UNKNOWN : GENUS_PLURALS[genus], GENUS_COLORS[genus], sumOf(genus))),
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
  const t: Translate = useT();
  const countFormatter = useCallback((value: number) => Math.round(value).toString(), []);
  const ofMax = t({ en: "of max", es: "del máximo", ca: "del màxim" });
  const shareFormatter = useCallback((value: number) => `${Math.round(value * 100)}% ${ofMax}`, [ofMax]);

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
      .filter((line) => line.key !== "unknown" || hasUnknown),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- samples grows in place: sampleCount tracks it
    [view, hasUnknown, samples, sampleCount]
  );

  return (
    <>
      <p className="text-sm">
        {lastSample
          ? <>
              {t({ en: "At {step}: ", es: "En {step}: ", ca: "A {step}: " }, { step: formatStep(lastSample.step, stepsPerGen, t) })}
              {shownSeries.map((line, i) => (
                <span key={line.key}>
                  {i > 0 && ", "}
                  <span style={{ color: line.color }}>{line.count(lastSample)} {t(line.label)}</span>
                </span>
              ))}
              {t({ en: ". Counted every {n} steps.", es: ". Contados cada {n} pasos.", ca: ". Comptats cada {n} passos." }, { n: sampleInterval })}
            </>
          : t({ en: "Plants and animals are counted every {n} steps.", es: "Las plantas y los animales se cuentan cada {n} pasos.", ca: "Les plantes i els animals es compten cada {n} passos." }, { n: sampleInterval })}
      </p>
      {isContinuous && <p className="text-sm">{t({ en: "Last generation: {births} births and {deaths} deaths.", es: "Última generación: {births} nacimientos y {deaths} muertes.", ca: "Última generació: {births} naixements i {deaths} morts." }, { births: lastBirths, deaths: lastDeaths })}</p>}
      {hasGenera && (
        <div className="flex items-center gap-2">
          <label htmlFor="population-chart-view" className="text-sm">{t({ en: "Show", es: "Mostrar", ca: "Mostra" })}</label>
          <select
            id="population-chart-view"
            value={view}
            onChange={(e) => setSampleView(e.target.value as SampleView)}
            className="min-w-0 bg-grey-mid p-1 text-sm"
          >
            {SAMPLE_VIEWS.map(({ value, label }) => (
              <option key={value} value={value}>{t(label)}</option>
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
