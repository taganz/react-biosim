"use client";

import Button from "../global/Button";
import { useAtomValue } from "jotai";
import { worldControllerAtom, simulationDataAtom } from "./store";
import worldControllerSimDataHotChange from "@/simulation/world/worldControllerSimDataHotChange";
import { checkWaterSettings } from "@/simulation/water/checkWaterSettings";
import { useT } from "@/components/i18n/useLang";
import { waterErrorText } from "@/components/i18n/waterText";

export default function UpdateParametersButton() {
  const worldController = useAtomValue(worldControllerAtom);
  const simulationData = useAtomValue(simulationDataAtom);
  // the restored creatures also take their mass from the cloud; Scenario → World → Water says why
  const t = useT();
  const waterErrorKey = checkWaterSettings(simulationData).errorIssues[0];
  const waterError = waterErrorKey === undefined ? undefined : t(waterErrorText(waterErrorKey));

  //TODO canvas size hot change could lead to unknown results
  
  const handleClick = () => {
    if (worldController) {
      worldControllerSimDataHotChange(worldController, simulationData);
    } else {
      console.warn("UpdateParametersButton worldController not found!")
    }

  };

  return (
    <Button variant="primary" disabled={waterError !== undefined}
      title={waterError ? t({ en: "Cannot update: {error}", es: "No se puede actualizar: {error}", ca: "No es pot actualitzar: {error}" }, { error: waterError }) : undefined} onClick={handleClick}>
      {t({ en: "Update simulation", es: "Actualizar simulación", ca: "Actualitza la simulació" })}
    </Button>
  );
}
