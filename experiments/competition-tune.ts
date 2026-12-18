/*
 * Runs the scenario of the classroom page about competition (simulation/aula/competitionScenario.ts)
 * without the browser, for several seeds, and prints the share of the blue ones and the food each
 * species takes per generation, and when one species was left alone.
 *
 *   npx tsx experiments/competition-tune.ts food=same speed=blue [generations=60] [seeds=1-10] [quiet=1] [tuning='{"slow":1.2}']
 */
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { evolutionSimulationData } from "@/simulation/aula/evolutionScenarios";
import { COMPETITION_TUNING, COMPETITION_KINDS, competitionOverrides, CompetitionOptions, measureCompetition } from "@/simulation/aula/competitionScenario";

(globalThis as Record<string, unknown>).window = globalThis;

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const options: CompetitionOptions = {
  food: (args.food ?? "same") as CompetitionOptions["food"],
  speed: (args.speed ?? "blue") as CompetitionOptions["speed"],
};
if (args.tuning) Object.assign(COMPETITION_TUNING, JSON.parse(args.tuning));
const generations = Number(args.generations ?? 60);
const [from, to] = (args.seeds ?? "1-10").split("-").map(Number);
const quiet = args.quiet === "1";

function run(seed: number): Promise<string> {
  return new Promise((resolve) => {
    const controller = new WorldController(startUpScenarioSimulationData);
    const sim = evolutionSimulationData(controller, competitionOverrides(options), seed);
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
      const s = measureCompetition(controller);
      last = `b${s.blue.toFixed(0).padStart(3)} food b${s.blueFood.toFixed(0).padStart(3)} o${s.orangeFood.toFixed(0).padStart(3)}`;
      if (!quiet) console.log(`seed ${seed} gen ${String(gen).padStart(3)} ${last} `);
      if ((s.blue === 0 || s.orange === 0) && fixedAt === null) fixedAt = gen;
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
