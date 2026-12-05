import { SavedSimulationData } from "./data/SavedSimulationData";

/**
 * A saved file as a setup: settings and map, without creatures, history or run state. Loading it
 * starts a new run from generation 1. It drops species, stats, startGenomes, cellWater and cellRadiation, and the
 * random state of the run (runSeed, rngState); the seed setting stays.
 * Used by serializeSetup (My scenarios) and by the brain editor (Save as setup).
 */
export function setupOf(data: SavedSimulationData): SavedSimulationData {
  const { species, stats, startGenomes, cellWater, cellRadiation, ...setup } = data;
  const { runSeed, rngState, ...worldControllerData } = setup.worldControllerData;
  return {
    ...setup,
    worldControllerData: { ...worldControllerData, currentGen: 1, currentStep: 1, lastGenerationDuration: 0, totalTime: 0 },
  };
}
