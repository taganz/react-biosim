"use client";

import { useCallback } from "react";
import { SingleGeneration } from "@/simulation/world/stats/GenerationRegistry";
import LinearGraph from "@/components/global/graphs/LinearGraph";
import useWorldValue from "@/hooks/useWorldValue";
import { useT } from "@/components/i18n/useLang";
import { FITNESS_VALUE_TEXT } from "@/components/i18n/engineText";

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
  const t = useT();
  const fitnessMethod = useWorldValue((world) => world.generations.selectionMethod.name, "");
  const fitnessEngineName = useWorldValue((world) => world.generations.selectionMethod.fitnessValueName, "");
  const fitnessValueName = isContinuous
    ? t({ en: "Population", es: "Población", ca: "Població" })
    : FITNESS_VALUE_TEXT[fitnessMethod] ? t(FITNESS_VALUE_TEXT[fitnessMethod]) : fitnessEngineName;
  const lastBirths = useWorldValue((world) => world.generations.lastBirths, 0);
  const lastDeaths = useWorldValue((world) => world.generations.lastDeaths, 0);
  const lastFitnessMaxValue = useWorldValue((world) => world.generations.lastFitnessMaxValue, 0);

  const fitnessFormatter = useCallback((value: number) => value.toFixed(1), []);
  const generationLabel = t({ en: "Generation #", es: "Generación n.º ", ca: "Generació núm. " });
  const generationFormatter = useCallback((value: number) => generationLabel + Math.round(value).toString(), [generationLabel]);

  return (
    <>
      {isContinuous ? (
        <p className="text-sm">{t({ en: "At the end of the last generation: {creatures} creatures, {births} births and {deaths} deaths during it.", es: "Al final de la última generación: {creatures} criaturas, {births} nacimientos y {deaths} muertes durante ella.", ca: "Al final de l'última generació: {creatures} criatures, {births} naixements i {deaths} morts durant ella." }, { creatures: lastFitnessMaxValue, births: lastBirths, deaths: lastDeaths })}</p>
      ) : (
        <p className="text-sm">
          {fitnessValueName}, {t({ en: "last generation:", es: "última generación:", ca: "última generació:" })} <b>{currentGen > 1 ? fitnessFormatter(lastFitnessMaxValue) : "-"}</b>
        </p>
      )}
      <p className="text-xs">
        {t({ en: "Horizontal axis: generation. Vertical axis: {axis}. Hover the chart to read a generation, and scroll on it to zoom.", es: "Eje horizontal: generación. Eje vertical: {axis}. Pasa el ratón por el gráfico para leer una generación, y desplaza la rueda sobre él para ampliar.", ca: "Eix horitzontal: generació. Eix vertical: {axis}. Passa el ratolí pel gràfic per llegir una generació, i fes girar la roda sobre ell per ampliar." }, { axis: isContinuous ? t({ en: "creatures alive at the end of the generation", es: "criaturas vivas al final de la generación", ca: "criatures vives al final de la generació" }) : fitnessValueName })}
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
