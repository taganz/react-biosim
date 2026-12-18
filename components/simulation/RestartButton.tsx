"use client";

import Button from "../global/Button";
import { FaRedo } from "react-icons/fa";
import { useAtomValue } from "jotai";
import { simulationDataAtom, worldControllerAtom} from "./store";
import { checkWaterSettings } from "@/simulation/water/checkWaterSettings";
import { useT } from "@/components/i18n/useLang";
import { waterErrorText } from "@/components/i18n/waterText";

/** from this generation on, Restart asks before throwing the run away */
export const RESTART_CONFIRM_FROM_GENERATION = 10;

/**
 * Restarts from generation 1 with the Scenario draft, as the Restart buttons and the R key do.
 * error says why it cannot restart (the water settings), and then restart does nothing
 */
export function useRestart(): { restart: () => void; error: string | undefined } {
  const worldController = useAtomValue(worldControllerAtom);
  const simulationData = useAtomValue(simulationDataAtom);
  const t = useT();
  // Scenario → World → Water says why
  const waterError = checkWaterSettings(simulationData).errorIssues[0];
  const error = waterError === undefined ? undefined : t(waterErrorText(waterError));

  const restart = () => {
    if (!worldController) {
      console.warn("RestartButton worldController not found!");
      return;
    }
    if (error) return;
    // a long run is easy to lose with a stray click: ask first. Short runs restart at once
    const generation = worldController.currentGen;
    if (
      generation >= RESTART_CONFIRM_FROM_GENERATION &&
      !window.confirm(t({
        en: "Restart from generation 1? The evolution of this run (generation {generation}) will be lost. To keep it, cancel and save it first in the Files tab.",
        es: "¿Reiniciar desde la generación 1? Se perderá la evolución de esta ejecución (generación {generation}). Para conservarla, cancela y guárdala antes en la pestaña Archivos.",
        ca: "Reiniciar des de la generació 1? Es perdrà l'evolució d'aquesta execució (generació {generation}). Per conservar-la, cancel·la i desa-la abans a la pestanya Fitxers.",
      }, { generation }))
    ) {
      return;
    }
    // keep the code if it was chosen in Settings or the restart repeats the run (fixed seed,
    // no changes); otherwise this is a new run with a new code. A paused simulation stays paused
    worldController.startRun(simulationData, worldController.restartSimCode(simulationData), true, true);
  };

  return { restart, error };
}

interface Props {
  // icon only on narrow screens, for the control bar
  compact?: boolean;
}

export default function RestartButton({ compact = false }: Props) {
  const { restart, error } = useRestart();
  const t = useT();
  const label = t({ en: "Restart", es: "Reiniciar", ca: "Reinicia" });

  return (
    <Button variant="danger" icon={<FaRedo />} aria-label={label} title={error ? t({ en: "Cannot restart: {error}", es: "No se puede reiniciar: {error}", ca: "No es pot reiniciar: {error}" }, { error }) : `${label} (R)`}
      aria-keyshortcuts="R" disabled={error !== undefined} onClick={restart}>
      {compact ? <span className="hidden sm:inline">{label}</span> : label}
    </Button>
  );
}
