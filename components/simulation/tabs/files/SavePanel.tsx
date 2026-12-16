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

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export default function SavePanel() {
  const worldController = useAtomValue(worldControllerAtom);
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
      setStatus({ state: "loading", message: "Waiting for the next generation to start…" });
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
      setStatus({ state: "error", message: `Could not save the simulation: ${describeError(error)}` });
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
      setStatus({ state: "success", message: `Saved "${fileName}".` });
    } catch (error) {
      setStatus({ state: "error", message: `Could not save the simulation: ${describeError(error)}` });
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <p>
        Save the current simulation state, or only its setup, to load it later with Load .sim file,
        or show it as JSON code to copy somewhere else. Both keep the view options of the Simulation tab
        (Show objects, Show water…).
      </p>
      <CheckboxInput
        id="save-setup-only"
        checked={setupOnly}
        onChange={setSetupOnly}
        label="Setup only: the settings and the map, without creatures or history. Loading it starts a new run from generation 1"
      />
      {!setupOnly && (
        <CheckboxInput
          id="save-include-stats"
          checked={includeStats}
          onChange={setIncludeStats}
          label="Include the stats history (one short row per generation)"
        />
      )}
      <CheckboxInput
        id="save-include-lab"
        checked={includeLab}
        onChange={setIncludeLab}
        label={`Include the lab species (${labSpecies.length}): loading the file adds them to the Lab tab`}
      />
      <div className="flex flex-wrap gap-2">
        <Button onClick={handleSaveToFile}>Save to file</Button>
        <Button onClick={handleSave}>Show JSON to copy</Button>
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
