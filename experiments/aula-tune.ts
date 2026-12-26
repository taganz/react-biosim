/*
 * Runs the classroom scenario of /aula/ecosistema (simulation/aula/aulaScenario.ts) without the browser and
 * prints plants / herbivores / carnivores every few steps, to tune it.
 *
 *   npx tsx experiments/aula-tune.ts [sim=public/aula/escenario.sim] [carnivores=few] [herbivores=normal] \
 *     [rain=normal] [steps=3000] [every=100] [seed=1] [quiet=1] [tuning='{"worldControllerData":{...}}']
 *
 * sim: the base, a .sim file as the page loads it. Without it, the built-in scenario, with tuning
 * applied on top (its `brain` key sets weights of the animal genes).
 */
import fs from "node:fs";
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { AULA_DEFAULT_OPTIONS, AulaOptions, aulaBuiltInBase, aulaSimulationData, countAula, readAulaBase } from "@/simulation/aula/aulaScenario";

(globalThis as Record<string, unknown>).window = globalThis;

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const options = { ...AULA_DEFAULT_OPTIONS } as Record<string, string>;
for (const key of ["carnivores", "herbivores", "rain"]) if (args[key]) options[key] = args[key];
const steps = Number(args.steps ?? 3000);
const every = Number(args.every ?? 100);
/** quiet=1: print only a summary line (for sweeps) */
const quiet = args.quiet === "1";
const samples: { plants: number; herbivores: number; carnivores: number }[] = [];
const seed = Number(args.seed ?? 1);
const tuning = args.tuning ? JSON.parse(args.tuning) : {};

const controller = new WorldController(startUpScenarioSimulationData);
const base = args.sim ? readAulaBase(fs.readFileSync(args.sim, "utf8")) : aulaBuiltInBase(controller, tuning);
const sim = aulaSimulationData(controller, base, options as AulaOptions, seed);
// no pauses and few redraw events: nothing is drawn
sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
let done = 0;
let restarts = -1;
const start = performance.now();
const line = (label: string) => {
  const c = countAula(controller);
  if (label !== "0") samples.push(c);
  if (quiet) return;
  console.log(`${label.padStart(6)}  P ${String(c.plants).padStart(5)}  H ${String(c.herbivores).padStart(5)}  C ${String(c.carnivores).padStart(4)}`);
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
    const last = samples.slice(-5).map((c) => `${c.plants}/${c.herbivores}/${c.carnivores}`).join(" ");
    const min = (key: "plants" | "herbivores" | "carnivores") => Math.min(...samples.map((c) => c[key]));
    console.log(`${args.label ?? ""} ${JSON.stringify(options)} seed ${seed}: steps ${done} ${restarts > 0 ? "EXTINCT" : "alive"} `
      + `min P/H/C ${min("plants")}/${min("herbivores")}/${min("carnivores")} last ${last} ${((performance.now() - start) / done).toFixed(1)} ms/step`);
    process.exit(0);
  }
});
controller.startRun(sim);
