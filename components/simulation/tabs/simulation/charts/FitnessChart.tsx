"use client";

import { useCallback } from "react";
import { SingleGeneration } from "@/simulation/world/stats/GenerationRegistry";
import LinearGraph from "@/components/global/graphs/LinearGraph";
import useWorldValue from "@/hooks/useWorldValue";

const NO_GENERATIONS: SingleGeneration[] = [];

function getter(data: SingleGeneration): [number, number] {
  return [data.generation, data.maxFitnessValue];
}

// The fitness value of every generation (the population at its end, in continuous runs)
export default function FitnessChart() {
  // generationRegistry is replaced on restart, so read it through the hook instead of caching it
  const data = useWorldValue((world) => world.generationRegistry.generations, NO_GENERATIONS);
  // generations are pushed into the same array, so use the generation number to trigger graph redraws
  const currentGen = useWorldValue((world) => world.currentGen, 0);
  const isContinuous = useWorldValue((world) => world.generations.isContinuous, false);
  const fitnessValueName = useWorldValue(
    (world) => world.generations.isContinuous ? "Population" : world.generations.selectionMethod.fitnessValueName,
    ""
  );
  const lastBirths = useWorldValue((world) => world.generations.lastBirths, 0);
  const lastDeaths = useWorldValue((world) => world.generations.lastDeaths, 0);
  const lastFitnessMaxValue = useWorldValue((world) => world.generations.lastFitnessMaxValue, 0);

  const fitnessFormatter = useCallback((value: number) => value.toFixed(1), []);
  const generationFormatter = useCallback((value: number) => "Generation #" + Math.round(value).toString(), []);

  return (
    <>
      {isContinuous ? (
        <p className="text-sm">{`At the end of the last generation: ${lastFitnessMaxValue} creatures, ${lastBirths} births and ${lastDeaths} deaths during it.`}</p>
      ) : (
        <p className="text-sm">
          {fitnessValueName}, last generation: <b>{currentGen > 1 ? fitnessFormatter(lastFitnessMaxValue) : "-"}</b>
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
        yLabelFormatter={fitnessFormatter}
        className="aspect-[2/1] w-full bg-white"
      />
    </>
  );
}
