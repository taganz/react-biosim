/*
 * Runs the scenario of the classroom page about genetic drift (simulation/aula/driftScenario.ts)
 * without the browser, for several seeds, and prints the share of each lineage per generation and
 * when one was left alone.
 *
 *   npx tsx experiments/drift-tune.ts population=small selection=random [generations=60] [seeds=1-10] [quiet=1]
 */
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { evolutionSimulationData } from "@/simulation/aula/evolutionScenarios";
import { DRIFT_KINDS, driftOverrides, DriftOptions, measureDrift } from "@/simulation/aula/driftScenario";

(globalThis as Record<string, unknown>).window = globalThis;

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const options: DriftOptions = {
  population: (args.population ?? "small") as DriftOptions["population"],
  selection: (args.selection ?? "random") as DriftOptions["selection"],
};
const generations = Number(args.generations ?? 60);
const [from, to] = (args.seeds ?? "1-10").split("-").map(Number);
const quiet = args.quiet === "1";

function run(seed: number): Promise<string> {
  return new Promise((resolve) => {
    const controller = new WorldController(startUpScenarioSimulationData);
    const sim = evolutionSimulationData(controller, driftOverrides(options), seed);
    sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
    let gen = 0;
    let fixedAt: number | null = null;
    let restarts = -1;
    let last = "";
    const done = (text: string) => { controller.pause(); resolve(text); };
    controller.events.addEventListener(WorldEvents.initializeWorld, () => {
      restarts++;
      if (restarts > 0) done(`seed ${seed}: extinct at ${gen + 1}`);
    });
    controller.events.addEventListener(WorldEvents.endStep, () => {
      if (controller.currentStep !== controller.stepsPerGen) return;
      gen++;
      const s = measureDrift(controller);
      last = DRIFT_KINDS.map((k) => `${k.key[0]}${s[k.key].toFixed(0).padStart(3)}`).join(" ");
      if (!quiet) console.log(`seed ${seed} gen ${String(gen).padStart(3)} ${last} left ${s.kindsLeft}`);
      if (s.kindsLeft === 1 && fixedAt === null) fixedAt = gen;
      if (gen >= generations) done(`seed ${seed}: one left at ${fixedAt ?? "-"} | end ${last}`);
    });
    controller.startRun(sim);
  });
}

(async () => {
  console.log(JSON.stringify(options));
  for (let seed = from; seed <= to; seed++) console.log(await run(seed));
  process.exit(0);
})();
