import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import type { SimulationOverrides } from "@/simulation/headless/runHeadless";
import { evolutionSimulationData } from "@/simulation/aula/evolutionScenarios";

/** runs a classroom scenario by generations, with real timers, and returns the score of each generation */
export function runGenerations<S>(
  overrides: SimulationOverrides, seed: number, generations: number, measure: (c: WorldController) => S,
): Promise<S[]> {
  const controller = new WorldController(startUpScenarioSimulationData);
  const sim = evolutionSimulationData(controller, overrides, seed);
  sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
  const scores: S[] = [];
  return new Promise((resolve, reject) => {
    controller.events.addEventListener(WorldEvents.initializeWorld, () => {
      if (scores.length > 0) {
        controller.pause();
        reject(new Error(`died out after generation ${scores.length}`));
      }
    });
    controller.events.addEventListener(WorldEvents.endStep, () => {
      if (controller.currentStep !== controller.stepsPerGen) return;
      scores.push(measure(controller));
      if (scores.length === generations) {
        controller.pause();
        resolve(scores);
      }
    });
    controller.startRun(sim);
  });
}
