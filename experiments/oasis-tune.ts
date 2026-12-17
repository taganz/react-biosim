/*
 * Runs the scenario of /aula/oasis (simulation/aula/oasisScenario.ts) without the browser and prints
 * plants / herbivores / carnivores every few steps, to tune it.
 *
 *   npx tsx experiments/oasis-tune.ts [sim=public/aula/escenario.sim] [oases=one] [life=herbivores] \
 *     [steps=3000] [every=100] [seed=1] [drought=<step>] [quiet=1] [d=<diameter>] [start=<factor>]
 */
import fs from "node:fs";
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { countAula, readAulaBase } from "@/simulation/aula/aulaScenario";
import { applyDrought, countByOasis, OASIS_DEFAULT_OPTIONS, OASIS_TUNING, OasisOptions, oasisSimulationData } from "@/simulation/aula/oasisScenario";

(globalThis as Record<string, unknown>).window = globalThis;

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const options = { ...OASIS_DEFAULT_OPTIONS } as Record<string, string>;
for (const key of ["oases", "life"]) if (args[key]) options[key] = args[key];
const steps = Number(args.steps ?? 3000);
const every = Number(args.every ?? 100);
const quiet = args.quiet === "1";
const seed = Number(args.seed ?? 1);
const drought = args.drought ? Number(args.drought) : undefined;
if (args.upkeep) OASIS_TUNING.plantUpkeep = Number(args.upkeep);
if (args.seed_d) OASIS_TUNING.seedDistance = Number(args.seed_d);
if (args.d) OASIS_TUNING.oneDiameter = Number(args.d);
if (args.start) for (const k of ["plants", "herbivores", "carnivores"] as const) OASIS_TUNING.start[k] = Number(args.start);

const controller = new WorldController(startUpScenarioSimulationData);
const base = readAulaBase(fs.readFileSync(args.sim ?? "public/aula/escenario.sim", "utf8"));
const sim = oasisSimulationData(controller, base, options as OasisOptions, seed);
sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
let done = 0;
let restarts = -1;
let changing = false;
const start = performance.now();
const series: string[] = [];
const line = (label: string) => {
  const c = countAula(controller);
  const by = options.oases === "four" ? " [" + countByOasis(controller, "four").map((o) => `${o.plants}/${o.herbivores}/${o.carnivores}`).join(" ") + "]" : "";
  series.push(`${label}:${c.plants}/${c.herbivores}/${c.carnivores}${by}`);
  if (!quiet) console.log(`${label.padStart(6)}  P ${String(c.plants).padStart(5)}  H ${String(c.herbivores).padStart(5)}  C ${String(c.carnivores).padStart(4)}${by}`);
};
controller.events.addEventListener(WorldEvents.initializeWorld, () => {
  if (changing) return;
  restarts++;
  if (restarts > 0) console.log("-- extinct, restart");
  line("0");
});
controller.events.addEventListener(WorldEvents.endStep, () => {
  done++;
  if (done === drought) { changing = true; applyDrought(controller, options.oases as OasisOptions["oases"]); changing = false; if (!quiet) console.log("-- drought"); }
  if (done % every === 0) line(String(done));
  if (done >= steps || restarts > 0) {
    controller.pause();
    if (quiet) console.log(`${JSON.stringify(options)} seed ${seed}: ${series.join(" ")}`);
    console.log(`${((performance.now() - start) / done).toFixed(1)} ms/step`);
    process.exit(0);
  }
});
controller.startRun(sim);
