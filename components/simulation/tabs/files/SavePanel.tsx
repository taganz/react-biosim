"use client";

import Button from "@/components/global/Button";
import { labSpeciesAtom, worldControllerAtom } from "../../store";
import { saveLab } from "@/simulation/lab/labSpecies";
import { useAtomValue } from "jotai";
import { bittenPlantsColorAtom, showBittenPlantsAtom, showMutationsAtom, showRadiationAtom, showWaterAtom } from "../../store/guiControlsAtoms";
import CheckboxInput from "@/components/global/inputs/CheckboxInput";
import type WorldController from "@/simulation/world/WorldController";
import CopyToClipboardTextarea from "@/components/global/inputs/CopyToClipboardTextarea";
import StatusMessage from "@/components/global/StatusMessage";
import { LoadStatus } from "@/hooks/useSimulationLoader";
import { useState } from "react";
import { saveAs } from "file-saver";
import { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import { serializeSetup, serializeSimulationData } from "@/simulation/serialization/formatters/simulationDataSerialization";
import { useT } from "@/components/i18n/useLang";

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function SavePanel() {
  const worldController = useAtomValue(worldControllerAtom);
  const t = useT();
  const [dataSavedWorld, setDataSavedWorld] = useState("");
  const [includeStats, setIncludeStats] = useState(false);
  // only the settings and the map: loading it starts a new run from generation 1
  const [setupOnly, setSetupOnly] = useState(false);
  const labSpecies = useAtomValue(labSpeciesAtom);
  const [includeLab, setIncludeLab] = useState(true);
  const [status, setStatus] = useState<LoadStatus>({ state: "idle" });
  // a saved file keeps what the world shows, so that loading it looks the same
  const showWater = useAtomValue(showWaterAtom);
  const showRadiation = useAtomValue(showRadiationAtom);
  const showMutations = useAtomValue(showMutationsAtom);
  const showBittenPlants = useAtomValue(showBittenPlantsAtom);
  const bittenPlantsColor = useAtomValue(bittenPlantsColorAtom);

  const toJson = (worldController: WorldController) => {
    const savedWorld : SavedSimulationData = setupOnly
      ? serializeSetup(worldController)
      : serializeSimulationData(worldController, includeStats);
    if (includeLab && labSpecies.length > 0) savedWorld.lab = saveLab(labSpecies);
    savedWorld.viewOptions = {
      showObjects: worldController.showObjects, showWater, showRadiation, showMutations, showBittenPlants,
      bittenPlantsColor,
    };
    return JSON.stringify(savedWorld, null, 2);
  };

  // during the pause between generations, or the wait after an extinction, the world is half way:
  // wait until it is between two steps, then save
  const whenBetweenSteps = async (worldController: WorldController) => {
    if (worldController.isWaiting) {
      setStatus({ state: "loading", message: t({ en: "Waiting for the next generation to start…", es: "Esperando a que empiece la siguiente generación…", ca: "Esperant que comenci la generació següent…" }) });
      await worldController.untilBetweenSteps();
    }
  };

  const handleSave = async () => {
    if (!worldController) return;
    try {
      await whenBetweenSteps(worldController);
      setDataSavedWorld(toJson(worldController));
      setStatus({ state: "idle" });
    } catch (error) {
      setStatus({ state: "error", message: t({ en: "Could not save the simulation: {error}", es: "No se ha podido guardar la simulación: {error}", ca: "No s'ha pogut desar la simulació: {error}" }, { error: describeError(error) }) });
    }
  };

  const handleSaveToFile = async () => {
    if (!worldController) return;
    try {
      await whenBetweenSteps(worldController);
      const jsonSavedWorld = toJson(worldController);
      // the file is not shown: a long run is several MB, and any JSON shown before is now out of date
      setDataSavedWorld("");

      const fileName = setupOnly
        ? `sim ${worldController.simCode} setup.sim`
        : `sim ${worldController.simCode} generation ${worldController.currentGen.toString()}.sim`;
      const blob = new Blob([jsonSavedWorld], { type: "application/json;charset=utf-8" });
      saveAs(blob, fileName);
      setStatus({ state: "success", message: t({ en: "Saved \"{file}\".", es: "Guardado «{file}».", ca: "S'ha desat «{file}»." }, { file: fileName }) });
    } catch (error) {
      setStatus({ state: "error", message: t({ en: "Could not save the simulation: {error}", es: "No se ha podido guardar la simulación: {error}", ca: "No s'ha pogut desar la simulació: {error}" }, { error: describeError(error) }) });
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <p>
{t({ en: "Save the current simulation state, or only its setup, to load it later with Load .sim file, or show it as JSON code to copy somewhere else. Both keep the view options of the Simulation tab (Show objects, Show water…).", es: "Guarda el estado actual de la simulación, o solo su configuración, para cargarlo después con Cargar archivo .sim, o muéstralo como código JSON para copiarlo en otro sitio. Los dos conservan las opciones de vista de la pestaña Simulación (Mostrar objetos, Mostrar agua…).", ca: "Desa l'estat actual de la simulació, o només la seva configuració, per carregar-lo després amb Carrega un fitxer .sim, o mostra'l com a codi JSON per copiar-lo en un altre lloc. Tots dos conserven les opcions de visualització de la pestanya Simulació (Mostra els objectes, Mostra l'aigua…)." })}
      </p>
      <CheckboxInput
        id="save-setup-only"
        checked={setupOnly}
        onChange={setSetupOnly}
        label={t({ en: "Setup only: the settings and the map, without creatures or history. Loading it starts a new run from generation 1", es: "Solo la configuración: los ajustes y el mapa, sin criaturas ni historial. Al cargarlo empieza una ejecución nueva desde la generación 1", ca: "Només la configuració: els ajustos i el mapa, sense criatures ni historial. En carregar-lo comença una execució nova des de la generació 1" })}
      />
      {!setupOnly && (
        <CheckboxInput
          id="save-include-stats"
          checked={includeStats}
          onChange={setIncludeStats}
          label={t({ en: "Include the stats history (one short row per generation)", es: "Incluir el historial de estadísticas (una fila corta por generación)", ca: "Inclou l'historial d'estadístiques (una fila curta per generació)" })}
        />
      )}
      <CheckboxInput
        id="save-include-lab"
        checked={includeLab}
        onChange={setIncludeLab}
        label={t({ en: "Include the lab species ({n}): loading the file adds them to the Lab tab", es: "Incluir las especies del laboratorio ({n}): al cargar el archivo se añaden a la pestaña Laboratorio", ca: "Inclou les espècies del laboratori ({n}): en carregar el fitxer s'afegeixen a la pestanya Laboratori" }, { n: labSpecies.length })}
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={handleSaveToFile}>{t({ en: "Save to file", es: "Guardar en un archivo", ca: "Desa en un fitxer" })}</Button>
        <Button onClick={handleSave}>{t({ en: "Show JSON to copy", es: "Mostrar JSON para copiar", ca: "Mostra el JSON per copiar" })}</Button>
      </div>
      <StatusMessage status={status} />
      {dataSavedWorld && (
        <CopyToClipboardTextarea
          value={dataSavedWorld}
          maxRows={20}
          minRows={5}
          withScrollbar
        />
      )}
    </div>
  );
}
