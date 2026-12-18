/*
 * Runs the scenario of the classroom page about speciation (simulation/aula/speciationScenario.ts)
 * without the browser and prints, every few generations, the share in a safe zone and how alike the
 * genomes of the two halves are.
 *
 *   npx tsx experiments/speciation-tune.ts barrier=mountain environments=different [generations=60] [seeds=1-3]
 *   [tuning='{"worldGenerationsData":{...}}'] is applied on top of the scenario.
 */
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { applyOverrides } from "@/simulation/headless/runHeadless";
import { evolutionSimulationData } from "@/simulation/aula/evolutionScenarios";
import { measureSpeciation, speciationOverrides, SpeciationOptions } from "@/simulation/aula/speciationScenario";

(globalThis as Record<string, unknown>).window = globalThis;

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const options: SpeciationOptions = {
  barrier: (args.barrier ?? "mountain") as SpeciationOptions["barrier"],
  environments: (args.environments ?? "different") as SpeciationOptions["environments"],
};
const generations = Number(args.generations ?? 60);
const [from, to] = (args.seeds ?? "1-3").split("-").map(Number);
const tuning = args.tuning ? JSON.parse(args.tuning) : {};

function run(seed: number): Promise<string> {
  return new Promise((resolve) => {
    const controller = new WorldController(startUpScenarioSimulationData);
    const sim = evolutionSimulationData(controller, applyOverrides(speciationOverrides(options), tuning), seed);
    sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
    let gen = 0;
    let restarts = -1;
    const points: string[] = [];
    const done = (text: string) => { controller.pause(); resolve(text); };
    controller.events.addEventListener(WorldEvents.initializeWorld, () => {
      restarts++;
      if (restarts > 0) done(`seed ${seed}: extinct at ${gen + 1} | ${points.join(" ")}`);
    });
    controller.events.addEventListener(WorldEvents.endStep, () => {
      if (controller.currentStep !== controller.stepsPerGen) return;
      gen++;
      const s = measureSpeciation(controller);
      if (gen === 1 || gen % 10 === 0) points.push(`g${gen}:${s.survivalPercent.toFixed(0)}/${s.sharedPercent.toFixed(0)}`);
      if (gen >= generations) done(`seed ${seed}: ${points.join(" ")}  (survival/shared %)`);
    });
    controller.startRun(sim);
  });
}

(async () => {
  console.log(JSON.stringify(options), args.tuning ?? "");
  for (let seed = from; seed <= to; seed++) console.log(await run(seed));
  process.exit(0);
})();
