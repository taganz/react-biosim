import WorldController from "./WorldController";
import { SimulationData } from "../SimulationData";
import { SavedSimulationData } from "../serialization/data/SavedSimulationData";
import deserializeSimulationData from "../serialization/formatters/simulationDataSerialization";

// Both loaders keep the play / pause state: a paused simulation shows the loaded world and
// waits for Play. Starting the new run stops the loop of the old one, so no pause is needed first.

// parse and deserialize before touching the running simulation, so a bad file leaves it running
export function loadSavedWorldAndResumeRun(worldController: WorldController, data: string)
               : SimulationData {
  const parsed : SavedSimulationData = JSON.parse(data);
  const simulationData : SimulationData = deserializeSimulationData(worldController, parsed);
  // a setup has no creatures: it starts a new run, like a demo scenario
  if (!simulationData.species && !simulationData.startGenomes) {
    startRunKeepingCode(worldController, simulationData);
  // a file saved at the start of a generation has genomes instead of creatures
  } else if (simulationData.startGenomes) {
    worldController.startGeneration(simulationData, true);
  } else {
    worldController.resumeRun(simulationData, undefined, true);
  }
  return simulationData;
}

export function loadSavedSimulationAndStartRun(worldController: WorldController, data: string)
              : SimulationData {
  const parsed = JSON.parse(data) as SavedSimulationData;
  const simulationData : SimulationData = deserializeSimulationData(worldController, parsed);
  startRunKeepingCode(worldController, simulationData);
  return simulationData;
}

// the run keeps the code of the file (a new random one if it has none),
// and like any loaded code it is replaced at the next restart
function startRunKeepingCode(worldController: WorldController, simulationData: SimulationData): void {
  worldController.startRun(simulationData, simulationData.worldControllerData.simCode || undefined, true, true);
  worldController.isSimCodeRandom = true;
}
