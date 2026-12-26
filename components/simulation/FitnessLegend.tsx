"use client";

import useWorldValue from "@/hooks/useWorldValue";
import WorldController from "@/simulation/world/WorldController";
import CreaturePhenothype from "@/simulation/creature/CreaturePhenothype";
import { KnownTrophicLevel } from "@/simulation/creature/genus";
import { PhenotypeMetric, isTraitMetric, traitRange } from "@/simulation/creature/phenotypeMetrics";
import { useT } from "@/components/i18n/useLang";
import { TROPHIC_LEVEL_PLURALS } from "./tabs/population/genusLabels";
import { PHENOTYPE_METRIC_LABELS } from "./phenotypeMetricLabels";

const LEVELS: KnownTrophicLevel[] = ["plant", "animal_small", "animal_large"];
const GRADIENTS = LEVELS.map((level) =>
  `linear-gradient(to right, ${[0, 0.25, 0.5, 0.75, 1].map((share) => CreaturePhenothype.fitnessColor(level, share)).join(", ")})`);

// "min|max" of each level, joined by ";": a string, so useWorldValue can compare it. A rate is given per 100 steps
function scaleRanges(world: WorldController): string {
  const { phenotypeColorMode, phenotypeMetric } = world.generations;
  if (phenotypeColorMode !== "fitness") return "";
  return LEVELS.map((level) => {
    const [min, max] = isTraitMetric(phenotypeMetric)
      ? traitRange(phenotypeMetric, world.simData)
      : [0, 100 * world.generationRegistry.phenotypeScale.top(level, phenotypeMetric)];
    return `${Number(min.toPrecision(2))}|${Number(max.toPrecision(2))}`;
  }).join(";");
}

/** The scale of the shades of the "fitness" phenotype mode, for each trophic level; nothing in the other modes */
export default function FitnessLegend() {
  const t = useT();
  const ranges = useWorldValue(scaleRanges, "");
  const metric = useWorldValue<PhenotypeMetric>((world) => world.generations.phenotypeMetric, "food");
  if (!ranges) return null;
  const isTrait = isTraitMetric(metric);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <b>
        {t(PHENOTYPE_METRIC_LABELS[metric])}
        {!isTrait && t({ en: " (per 100 steps)", es: " (por 100 pasos)", ca: " (per 100 passos)" })}
        {metric === "birthMass" && t({ en: " (× the usual mass)", es: " (× la masa habitual)", ca: " (× la massa habitual)" })}:
      </b>
      {ranges.split(";").map((range, i) => {
        const [min, max] = range.split("|");
        return (
          <span key={LEVELS[i]} className="flex items-center gap-1">
            {t(TROPHIC_LEVEL_PLURALS[LEVELS[i]])}
            {!isTrait && max === "0"
              ? <> {t({ en: "none yet", es: "nada aún", ca: "res encara" })}</>
              : <>
                  {" "}{min}
                  <span className="h-3 w-12" style={{ background: GRADIENTS[i] }} aria-hidden="true" />
                  {max}
                </>}
          </span>
        );
      })}
    </div>
  );
}
