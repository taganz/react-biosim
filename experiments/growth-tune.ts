/*
 * Runs the scenario of /aula/poblaciones (simulation/aula/growthScenario.ts) without the browser and
 * prints plants / herbivores every few steps, to tune it.
 *
 *   npx tsx experiments/growth-tune.ts [sim=public/aula/escenario.sim] [life=plants] [rain=normal] \
 *     [start=few] [steps=2000] [every=50] [seed=1] [quiet=1]
 *     [rainf=<rain factor of the chosen rain>] [wc='{"KEY":value}'] [rainType=...]
 */
import fs from "node:fs";
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { countAula, readAulaBase } from "@/simulation/aula/aulaScenario";
import { GROWTH_DEFAULT_OPTIONS, GrowthOptions, growthSimulationData, GROWTH_TUNING } from "@/simulation/aula/growthScenario";

(globalThis as Record<string, unknown>).window = globalThis;

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const options = { ...GROWTH_DEFAULT_OPTIONS } as Record<string, string>;
for (const key of ["life", "rain", "start"]) if (args[key]) options[key] = args[key];
const steps = Number(args.steps ?? 2000);
const every = Number(args.every ?? 50);
const quiet = args.quiet === "1";
const seed = Number(args.seed ?? 1);

if (args.rainf) GROWTH_TUNING.rain[options.rain as GrowthOptions["rain"]] = Number(args.rainf);
const controller = new WorldController(startUpScenarioSimulationData);
const base = readAulaBase(fs.readFileSync(args.sim ?? "public/aula/escenario.sim", "utf8"));
const sim = growthSimulationData(controller, base, options as GrowthOptions, seed);
sim.worldControllerData = { ...sim.worldControllerData, ...(args.wc ? JSON.parse(args.wc) : {}), pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
if (args.rainType) sim.waterData = { ...sim.waterData, rainType: args.rainType as typeof sim.waterData.rainType };
let done = 0;
let restarts = -1;
const start = performance.now();
const series: string[] = [];
const line = (label: string) => {
  const c = countAula(controller);
  series.push(`${label}:${c.plants}/${c.herbivores}`);
  if (!quiet) console.log(`${label.padStart(6)}  P ${String(c.plants).padStart(5)}  H ${String(c.herbivores).padStart(5)}`);
};
controller.events.addEventListener(WorldEvents.initializeWorld, () => {
  restarts++;
  if (restarts > 0) console.log("-- extinct, restart");
  line("0");
});
controller.events.addEventListener(WorldEvents.endStep, () => {
  done++;
  if (done % every === 0) line(String(done));
  if (done >= steps || restarts > 0) {
    controller.pause();
    if (quiet) console.log(`${JSON.stringify(options)} seed ${seed}: ${series.join(" ")}`);
    console.log(`${((performance.now() - start) / done).toFixed(1)} ms/step`);
    process.exit(0);
  }
});
controller.startRun(sim);
