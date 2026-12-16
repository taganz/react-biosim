/*
 * Runs the scenarios of the classroom pages about evolution (simulation/aula/evolutionScenarios.ts)
 * without the browser and prints what each generation scored, to tune them.
 *
 *   npx tsx experiments/evolution-tune.ts exp=selection zone=left size=large [mutation=normal] [generations=40] [seed=1] [quiet=1]
 *   npx tsx experiments/evolution-tune.ts exp=maze maze=easy [generations=60] [seed=1] [quiet=1]
 *   [tuning='{"worldGenerationsData":{...}}'] is applied on top of the scenario.
 */
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { applyOverrides } from "@/simulation/headless/runHeadless";
import {
  evolutionSimulationData, mazeOverrides, MazeOptions, measureMaze, measureSelection, selectionOverrides, SelectionOptions,
} from "@/simulation/aula/evolutionScenarios";

(globalThis as Record<string, unknown>).window = globalThis;

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const exp = args.exp ?? "selection";
const generations = Number(args.generations ?? 40);
const seed = Number(args.seed ?? 1);
const quiet = args.quiet === "1";
const tuning = args.tuning ? JSON.parse(args.tuning) : {};

const scenario = exp === "maze"
  ? mazeOverrides({ maze: (args.maze ?? "easy") as MazeOptions["maze"] })
  : selectionOverrides({ zone: (args.zone ?? "left") as SelectionOptions["zone"], size: (args.size ?? "large") as SelectionOptions["size"], mutation: (args.mutation ?? "normal") as SelectionOptions["mutation"] });

const controller = new WorldController(startUpScenarioSimulationData);
const sim = evolutionSimulationData(controller, applyOverrides(scenario, tuning), seed);
sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };

let restarts = -1;
let gen = 0;
const scores: string[] = [];
let firstArrival: number | null = null;
let reach50: number | null = null;
const start = performance.now();
controller.events.addEventListener(WorldEvents.initializeWorld, () => {
  restarts++;
  if (restarts > 0) {
    console.log(`-- extinct at generation ${gen + 1}`);
    finish();
  }
});
controller.events.addEventListener(WorldEvents.endStep, () => {
  if (controller.currentStep !== controller.stepsPerGen) return;
  gen++;
  let line: string;
  if (exp === "maze") {
    const s = measureMaze(controller);
    if (s.arrived > 0 && firstArrival === null) firstArrival = gen;
    line = `best ${s.bestPercent.toFixed(0).padStart(3)}%  avg ${s.averagePercent.toFixed(0).padStart(3)}%  arrived ${s.arrived}`;
    scores.push(`${s.averagePercent.toFixed(0)}/${s.arrived}`);
  } else {
    const s = measureSelection(controller);
    if (s.survivalPercent >= 50 && reach50 === null) reach50 = gen;
    line = `survival ${s.survivalPercent.toFixed(1).padStart(5)}%`;
    scores.push(s.survivalPercent.toFixed(0));
  }
  if (!quiet) console.log(`gen ${String(gen).padStart(3)}  ${line}`);
  if (gen >= generations) finish();
});

function finish() {
  controller.pause();
  const seconds = (performance.now() - start) / 1000;
  console.log(`${JSON.stringify(args)}: ${gen} gens in ${seconds.toFixed(1)} s`
    + (exp === "maze" ? ` first arrival ${firstArrival}` : ` 50% at ${reach50}`)
    + ` | ${scores.filter((_, i) => i % (exp === "maze" ? 25 : 5) === 0 || i === scores.length - 1).join(" ")}`);
  process.exit(0);
}

controller.startRun(sim);
