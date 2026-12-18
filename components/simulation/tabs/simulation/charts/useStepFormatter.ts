import { useCallback } from "react";
import useWorldValue from "@/hooks/useWorldValue";
import { Translate, useT } from "@/components/i18n/useLang";

/** a step since the run started, as the generation and the step inside it, with the total */
export function formatStep(totalStep: number, stepsPerGen: number, t: Translate): string {
  const step = Math.round(totalStep);
  const generation = Math.floor((step - 1) / stepsPerGen) + 1;
  const stepInGeneration = step - (generation - 1) * stepsPerGen;
  return t({
    en: "generation #{generation}, step {step} ({total} in total)",
    es: "generación n.º {generation}, paso {step} ({total} en total)",
    ca: "generació núm. {generation}, pas {step} ({total} en total)",
  }, { generation, step: stepInGeneration, total: step });
}

// the label of a step on the x axis of the charts sampled every few steps
export default function useStepFormatter() {
  const stepsPerGen = useWorldValue((world) => world.stepsPerGen, 1);
  const t = useT();
  return useCallback(
    (value: number) => {
      const label = formatStep(value, stepsPerGen, t);
      return label.charAt(0).toUpperCase() + label.slice(1);
    },
    [stepsPerGen, t]
  );
}
