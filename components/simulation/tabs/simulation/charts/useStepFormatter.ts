import { useCallback } from "react";
import useWorldValue from "@/hooks/useWorldValue";

// the label of a step on the x axis of the charts sampled every few steps
export default function useStepFormatter() {
  const stepsPerGen = useWorldValue((world) => world.stepsPerGen, 1);
  return useCallback(
    (value: number) => {
      const step = Math.round(value);
      return `Step ${step} (generation #${Math.floor((step - 1) / stepsPerGen) + 1})`;
    },
    [stepsPerGen]
  );
}
