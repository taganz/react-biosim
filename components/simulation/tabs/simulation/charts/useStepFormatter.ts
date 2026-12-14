import { useCallback } from "react";
import useWorldValue from "@/hooks/useWorldValue";

/** a step since the run started, as the generation and the step inside it, with the total */
export function formatStep(totalStep: number, stepsPerGen: number): string {
  const step = Math.round(totalStep);
  const generation = Math.floor((step - 1) / stepsPerGen) + 1;
  const stepInGeneration = step - (generation - 1) * stepsPerGen;
  return `generation #${generation}, step ${stepInGeneration} (${step} in total)`;
}

// the label of a step on the x axis of the charts sampled every few steps
export default function useStepFormatter() {
  const stepsPerGen = useWorldValue((world) => world.stepsPerGen, 1);
  return useCallback(
    (value: number) => {
      const label = formatStep(value, stepsPerGen);
      return label.charAt(0).toUpperCase() + label.slice(1);
    },
    [stepsPerGen]
  );
}
