"use client";

import { useRef, useState } from "react";
import { useAtom } from "jotai";
import { useClickAway } from "react-use";
import { FaSearchPlus, FaSlidersH } from "react-icons/fa";
import RestartButton, { useRestart } from "../RestartButton";
import PlayPauseButton from "../PlayPauseButton";
import Button from "@/components/global/Button";
import { SpeedControls, useSpeedSync } from "./SpeedControls";
import useWorldValue from "@/hooks/useWorldValue";
import useKeyboardShortcuts from "./useKeyboardShortcuts";
import LangSelect from "@/components/i18n/LangSelect";
import { useT } from "@/components/i18n/useLang";
import useFitnessText from "../useFitnessText";
import { lensOpenAtom } from "../store";

export default function ControlBar() {
  const t = useT();
  useSpeedSync();
  // Space plays or pauses, R restarts
  useKeyboardShortcuts(useRestart().restart);

  // the speed controls open in a panel that floats over the page
  const [speedOpen, setSpeedOpen] = useState(false);
  const speedRef = useRef<HTMLDivElement>(null);
  useClickAway(speedRef, () => setSpeedOpen(false));

  const [lensOpen, setLensOpen] = useAtom(lensOpenAtom);
  const lensLabel = t({ en: "Magnifier", es: "Lupa", ca: "Lupa" });

  const currentStep = useWorldValue((worldController) => worldController.currentStep, 1);
  const currentGeneration = useWorldValue((worldController) => worldController.currentGen, 0);
  const stepsPerGeneration = useWorldValue((worldController) => worldController.stepsPerGen, 0);
  const lastSurvivorCount = useWorldValue(
    (worldController) => worldController.generations.lastSurvivorsCount,
    0
  );
  const lastSurvivalRate = useWorldValue(
    (worldController) => worldController.generations.lastSurvivalRate,
    0
  );
  // a ranking keeps a fixed share of the creatures: its fitness shows instead of the survivors, whose
  // rate would always be that share. Continuous runs have no selection method
  const isContinuous = useWorldValue((worldController) => worldController.generations.isContinuous, false);
  const fitness = useFitnessText();
  const fitnessLabel = isContinuous || fitness.isSurvivalRate ? null : fitness.label;
  const fitnessUnit = fitness.unit;
  const lastFitness = useWorldValue(
    (worldController) => worldController.generations.lastFitnessMaxValue,
    0
  );
  // the generation and the step keep a fixed width, so the counters after them do not shift
  // while the numbers grow. "ch" is the width of a digit, and the digits are tabular.
  // The survivors are last, so their width does not move anything
  const stepWidth = `${String(stepsPerGeneration).length}ch`;

  return (
    // Everything must fit in one line, in the three languages: the title shows from xl, the names of Speed and
    // Restart from lg, and that of Play / Pause from sm; below that the buttons are icons
    <header className="sticky top-0 z-30 h-(--control-bar-height) border-b border-grey-mid bg-grey-dark">
      <div className="section-container relative flex h-full items-center gap-2 sm:gap-4 2xl:gap-8">
        <h1 className="hidden text-xl font-bold whitespace-nowrap xl:block">
          {t({ en: "Evolution Simulation", es: "Simulación de evolución", ca: "Simulació d'evolució" })}
        </h1>

        {/* tabular numbers and fixed widths so the text does not jump while the counters change */}
        <p className="flex gap-2 text-sm sm:gap-4 whitespace-nowrap tabular-nums">
          <span>
            <span className="hidden sm:inline">{t({ en: "Generation", es: "Generación", ca: "Generació" })} </span>
            <strong className="inline-block min-w-[4ch] sm:min-w-[6ch]">{currentGeneration}</strong>
          </span>
          <span>
            <span className="hidden sm:inline">{t({ en: "Step", es: "Paso", ca: "Pas" })} </span>
            <strong>
              <span className="inline-block text-right" style={{ minWidth: stepWidth }}>
                {currentStep}
              </span>
              /{stepsPerGeneration}
            </strong>
          </span>
          {fitnessLabel !== null ? (
            <span className="hidden lg:inline">
              {fitnessLabel}{" "}
              <strong>
                {currentGeneration > 1
                  ? `${Number.isInteger(lastFitness) ? lastFitness : lastFitness.toFixed(1)}${fitnessUnit ? ` ${fitnessUnit}` : ""}`
                  : "-"}
              </strong>
            </span>
          ) : (
            <span className="hidden lg:inline">
              {t({ en: "Survivors", es: "Supervivientes", ca: "Supervivents" })}{" "}
              <strong>
                {lastSurvivorCount ? `${(lastSurvivalRate * 100).toFixed(1)}%` : "-"}
              </strong>
            </span>
          )}
        </p>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <LangSelect className="w-14 bg-grey-mid sm:w-auto" />
          <Button
            icon={<FaSearchPlus />}
            variant={lensOpen ? "primary" : "grey"}
            aria-pressed={lensOpen}
            aria-label={lensLabel}
            title={t({
              en: "Magnifier: see part of the world enlarged",
              es: "Lupa: ver ampliada una parte del mundo",
              ca: "Lupa: veure ampliada una part del món",
            })}
            onClick={() => setLensOpen(!lensOpen)}
          />
          <div ref={speedRef}>
            <Button
              icon={<FaSlidersH />}
              aria-expanded={speedOpen}
              aria-label={t({ en: "Speed", es: "Velocidad", ca: "Velocitat" })}
              title={t({ en: "Speed", es: "Velocidad", ca: "Velocitat" })}
              onClick={() => setSpeedOpen(!speedOpen)}
            >
              <span className="hidden lg:inline">{t({ en: "Speed", es: "Velocidad", ca: "Velocitat" })}</span>
            </Button>
            {speedOpen && (
              <SpeedControls className="absolute right-4 top-full z-40 mt-2 w-max max-w-[calc(100vw-2rem)] rounded-md bg-grey-mid p-4 shadow-lg" />
            )}
          </div>
          <RestartButton compact />
          <PlayPauseButton />
        </div>
      </div>
    </header>
  );
}
