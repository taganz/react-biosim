import { useCallback, useRef, useState } from "react";
import { useAtomValue, useSetAtom, useStore } from "jotai";
import { labSpeciesAtom, loadedSpeciesAtom, newLabId, simulationDataAtom, worldControllerAtom } from "@/components/simulation/store";
import { loadLab, mergeLab } from "@/simulation/lab/labSpecies";
import { unlinkChanged } from "@/simulation/lab/labGeneration1";
import { loadSavedSimulationAndStartRun, loadSavedWorldAndResumeRun } from "@/simulation/world/loadWorld";
import { firstGenerationSpeciesNames, summarizeLoadedSpecies } from "@/simulation/creature/speciesSummary";
import { decodingFromData } from "@/simulation/creature/brain/geneTranslation";

export type LoadStatus =
  | { state: "idle" }
  | { state: "loading" | "success" | "error"; message: string };

// startRun: start the saved simulation from generation 1, resumeRun: continue from the saved generation
export type LoadAction = "startRun" | "resumeRun";

function describeError(error: unknown): string {
  if (error instanceof SyntaxError) return "it is not a valid simulation file (invalid JSON).";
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
  const [status, setStatus] = useState<LoadStatus>({ state: "idle" });
  // only the latest request may change the simulation, in case the user picks another file while one is loading
  const lastRequest = useRef(0);

  const load = useCallback(
    async (readText: () => Promise<string>, action: LoadAction, sourceName: string) => {
      if (!worldController) {
        setStatus({ state: "error", message: "The simulation is not ready yet, try again in a moment." });
        return;
      }

      const request = ++lastRequest.current;
      setStatus({ state: "loading", message: `Loading ${sourceName}…` });

      try {
        const text = await readText();
        if (request !== lastRequest.current) return;

        const simulationData =
          action === "startRun"
            ? loadSavedSimulationAndStartRun(worldController, text)
            : loadSavedWorldAndResumeRun(worldController, text);
        // a file saved with "Include the lab species": they are added to the lab
        let labAdded = 0;
        if (text.includes('"lab"')) {
          const incoming = loadLab(JSON.parse(text).lab);
          if (incoming.length > 0) {
            setLabSpecies((prev) => {
              const merged = mergeLab(prev, incoming, newLabId);
              labAdded = merged.added;
              return merged.species;
            });
          }
        }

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

        const labNote = labAdded > 0 ? ` ${labAdded} lab ${labAdded === 1 ? "species was" : "species were"} added to the Lab tab.` : "";

        setStatus({
          state: "success",
          message:
            (action === "startRun"
              ? `Loaded ${sourceName}.`
              : `Loaded ${sourceName} at generation ${simulationData.worldControllerData.currentGen}.`) + labNote,
        });
      } catch (error) {
        if (request !== lastRequest.current) return;
        console.error(`Error loading ${sourceName}:`, error);
        setStatus({ state: "error", message: `Could not load ${sourceName}: ${describeError(error)}` });
      }
    },
    [worldController, setSimulationData, setLoadedSpecies, setLabSpecies, store]
  );

  return { status, load };
}
