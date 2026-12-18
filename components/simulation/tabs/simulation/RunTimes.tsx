"use client";

import useWorldValue from "@/hooks/useWorldValue";
import { worldControllerAtom } from "../../store";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { useAtomValue } from "jotai";
import { useEffect, useState } from "react";
import { useT } from "@/components/i18n/useLang";

// counts the steps computed during each second; null until the first second has passed
function useStepsPerSecond(): number | null {
  const worldController = useAtomValue(worldControllerAtom);
  const [stepsPerSecond, setStepsPerSecond] = useState<number | null>(null);

  useEffect(() => {
    if (!worldController) return;

    let steps = 0;
    let since = performance.now();
    const countStep = () => steps++;
    const interval = window.setInterval(() => {
      const now = performance.now();
      setStepsPerSecond(Math.round((steps * 1000) / (now - since)));
      steps = 0;
      since = now;
    }, 1000);

    worldController.events.addEventListener(WorldEvents.endStep, countStep);
    return () => {
      worldController.events.removeEventListener(WorldEvents.endStep, countStep);
      window.clearInterval(interval);
    };
  }, [worldController]);

  return stepsPerSecond;
}

export default function RunTimes() {
  const lastGenerationDuration = useWorldValue(
    (worldController) => worldController.lastGenerationDuration,
    0
  );
  const totalTime = useWorldValue((worldController) => worldController.totalTime, 0);
  const isPaused = useWorldValue((worldController) => worldController.isPaused, false);
  const stepsPerSecond = useStepsPerSecond();
  const t = useT();

  // convert the total time to minutes
  const totalTimeMinutes = (totalTime / 1000 / 60).toFixed(2);

  const waitMessage = t({ en: "Wait...", es: "Espera...", ca: "Espera..." });

  return (
    <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
      <div>
        <strong>{t({ en: "Total time:", es: "Tiempo total:", ca: "Temps total:" })} </strong>
        {totalTime ? <span>{totalTimeMinutes} min</span> : waitMessage}
      </div>
      <div>
        <strong>{t({ en: "Last generation duration:", es: "Duración de la última generación:", ca: "Durada de l'última generació:" })} </strong>
        {lastGenerationDuration ? <span>{lastGenerationDuration} ms</span> : waitMessage}
      </div>
      <div>
        <strong>{t({ en: "Steps per second:", es: "Pasos por segundo:", ca: "Passos per segon:" })} </strong>
        {isPaused ? t({ en: "paused", es: "en pausa", ca: "en pausa" }) : stepsPerSecond !== null ? <span className="tabular-nums">{stepsPerSecond}</span> : waitMessage}
      </div>
    </div>
  );
}
