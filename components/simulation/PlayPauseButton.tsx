"use client";

import { useAtomValue } from "jotai";
import { FaPause, FaPlay } from "react-icons/fa";
import Button from "../global/Button";
import { worldControllerAtom } from "./store";
import useWorldValue from "@/hooks/useWorldValue";
import { useT } from "@/components/i18n/useLang";

export default function PlayPauseButton() {
  const worldController = useAtomValue(worldControllerAtom);
  const isPaused = useWorldValue((world) => world.isPaused, false);
  const t = useT();
  const label = isPaused
    ? t({ en: "Play", es: "Iniciar", ca: "Inicia" })
    : t({ en: "Pause", es: "Pausar", ca: "Pausa" });
  const space = t({ en: "Space", es: "Espacio", ca: "Espai" });

  const handleClick = () => {
    if (!worldController) return;
    if (isPaused) {
      worldController.resume();
    } else {
      worldController.pause();
    }
  };

  return (
    <Button
      variant="primary"
      // fixed width so the control bar does not jump when the label changes
      className="sm:min-w-28"
      icon={isPaused ? <FaPlay /> : <FaPause />}
      onClick={handleClick}
      aria-label={label}
      title={`${label} (${space})`}
      aria-keyshortcuts="Space"
    >
      {/* icon only on phones */}
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );
}
