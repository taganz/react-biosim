import { useCallback, useRef, useState } from "react";
import { useAtomValue, useSetAtom, useStore } from "jotai";
import {
  labSelectedIdAtom, labSpeciesAtom, labUndoAtom, loadedSpeciesAtom, newLabId, placeModeAtom, simulationDataAtom, worldControllerAtom,
} from "@/components/simulation/store";
import { LabSpecies, loadLab, mergeLab } from "@/simulation/lab/labSpecies";
import { unlinkChanged } from "@/simulation/lab/labGeneration1";
import { loadSavedSimulationAndStartRun, loadSavedWorldAndResumeRun } from "@/simulation/world/loadWorld";
import { firstGenerationSpeciesNames, summarizeLoadedSpecies } from "@/simulation/creature/speciesSummary";
import { decodingFromData } from "@/simulation/creature/brain/geneTranslation";
import { loadViewOptions } from "@/simulation/serialization/viewOptions";
import {
  bittenPlantsColorAtom, showBittenPlantsAtom, showMutationsAtom, showRadiationAtom, showWaterAtom,
} from "@/components/simulation/store/guiControlsAtoms";
import { Translate, useT } from "@/components/i18n/useLang";

export type LoadStatus =
  | { state: "idle" }
  | { state: "loading" | "success" | "error"; message: string };

// startRun: start the saved simulation from generation 1, resumeRun: continue from the saved generation
export type LoadAction = "startRun" | "resumeRun";

function describeError(error: unknown, t: Translate): string {
  if (error instanceof SyntaxError) return t({ en: "it is not a valid simulation file (invalid JSON).", es: "no es un archivo de simulación válido (JSON no válido).", ca: "no és un fitxer de simulació vàlid (JSON no vàlid)." });
  if (error instanceof Error) return error.message;
  return String(error);
}

// Loads a saved simulation into the running WorldController and reports progress and errors
export default function useSimulationLoader() {
  const worldController = useAtomValue(worldControllerAtom);
  const setSimulationData = useSetAtom(simulationDataAtom);
  const setLoadedSpecies = useSetAtom(loadedSpeciesAtom);
  const setLabSpecies = useSetAtom(labSpeciesAtom);
  const store = useStore();
  const t = useT();
  const [status, setStatus] = useState<LoadStatus>({ state: "idle" });
  // only the latest request may change the simulation, in case the user picks another file while one is loading
  const lastRequest = useRef(0);

  const load = useCallback(
    async (readText: () => Promise<string>, action: LoadAction, sourceName: string) => {
      if (!worldController) {
        setStatus({ state: "error", message: t({ en: "The simulation is not ready yet, try again in a moment.", es: "La simulación aún no está lista, inténtalo de nuevo en un momento.", ca: "La simulació encara no està a punt, torna-ho a provar d'aquí a un moment." }) });
        return;
      }

      const request = ++lastRequest.current;
      setStatus({ state: "loading", message: t({ en: "Loading {source}…", es: "Cargando {source}…", ca: "Carregant {source}…" }, { source: sourceName }) });

      try {
        const text = await readText();
        if (request !== lastRequest.current) return;

        const simulationData =
          action === "startRun"
            ? loadSavedSimulationAndStartRun(worldController, text)
            : loadSavedWorldAndResumeRun(worldController, text);
        // the lab of the earlier simulation is emptied; a file saved with "Include the lab species"
        // brings its own (to add species without loading, the Lab tab has Import species)
        const incoming: LabSpecies[] = text.includes('"lab"') ? loadLab(JSON.parse(text).lab) : [];
        const { species: newLab, added: labAdded } = mergeLab([], incoming, newLabId);
        setLabSpecies(newLab);
        store.set(labUndoAtom, {});
        store.set(labSelectedIdAtom, null);
        if (store.get(placeModeAtom)?.labId) store.set(placeModeAtom, null);

        // a setup brings what the world shows; an option the file does not have keeps its value
        const view = text.includes('"viewOptions"') ? loadViewOptions(JSON.parse(text).viewOptions) : {};
        if (view.showObjects !== undefined) worldController.setRunOptions({ showObjects: view.showObjects });
        if (view.showWater !== undefined) store.set(showWaterAtom, view.showWater);
        if (view.showRadiation !== undefined) store.set(showRadiationAtom, view.showRadiation);
        if (view.showMutations !== undefined) store.set(showMutationsAtom, view.showMutations);
        if (view.showBittenPlants !== undefined) store.set(showBittenPlantsAtom, view.showBittenPlants);
        if (view.bittenPlantsColor !== undefined) store.set(bittenPlantsColorAtom, view.bittenPlantsColor);

        // its species of generation 1 keep the link to a lab species only if it has their genes; the
        // others are found in the lab by their genes or added to it (syncGeneration1Atom)
        const decoding = decodingFromData(simulationData.worldGenerationsData);
        const generation1 = simulationData.constants?.POPULATION_DEFAULT_SPECIES;
        if (generation1?.length) {
          simulationData.constants = { ...simulationData.constants, POPULATION_DEFAULT_SPECIES: unlinkChanged(store.get(labSpeciesAtom), generation1, decoding) };
        }
        setSimulationData(simulationData);
        setLoadedSpecies({
          sourceName,
          summary: summarizeLoadedSpecies(simulationData),
          firstGenerationSpecies: firstGenerationSpeciesNames(simulationData),
          decoding,
        });

        const labNote = labAdded > 0 ? " " + t({ en: "The Lab tab now has the {n} lab species saved with it.", es: "La pestaña Laboratorio tiene ahora las {n} especies del laboratorio guardadas con él.", ca: "La pestanya Laboratori té ara les {n} espècies del laboratori desades amb ell." }, { n: labAdded }) : "";

        setStatus({
          state: "success",
          message:
            (action === "startRun"
              ? t({ en: "Loaded {source}.", es: "Cargado {source}.", ca: "S'ha carregat {source}." }, { source: sourceName })
              : t({ en: "Loaded {source} at generation {generation}.", es: "Cargado {source} en la generación {generation}.", ca: "S'ha carregat {source} a la generació {generation}." }, { source: sourceName, generation: simulationData.worldControllerData.currentGen })) + labNote,
        });
      } catch (error) {
        if (request !== lastRequest.current) return;
        console.error(`Error loading ${sourceName}:`, error);
        setStatus({ state: "error", message: t({ en: "Could not load {source}: {error}", es: "No se ha podido cargar {source}: {error}", ca: "No s'ha pogut carregar {source}: {error}" }, { source: sourceName, error: describeError(error, t) }) });
      }
    },
    [worldController, setSimulationData, setLoadedSpecies, setLabSpecies, store, t]
  );

  return { status, load };
}
