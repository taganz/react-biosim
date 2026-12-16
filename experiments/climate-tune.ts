/*
 * The natural selection page (/aula/seleccion) with a climate change: the safe zone moves to the
 * other side at the start of generation `change`, as the page's button does. Prints the survival of
 * each generation, to tune the mutation options.
 *
 *   npx tsx experiments/climate-tune.ts [zone=left] [size=large] [mutation=normal] [change=20] \
 *     [generations=60] [seed=1]
 */
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import {
  climateChangeZone, evolutionSimulationData, measureSelection, selectionOverrides, SelectionOptions,
} from "@/simulation/aula/evolutionScenarios";
import { changeWorldObjects } from "@/simulation/aula/GenerationsWorld";

(globalThis as Record<string, unknown>).window = globalThis;
console.log = () => {};
const print = (text: string) => process.stdout.write(text + "\n");

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const options = {
  zone: args.zone ?? "left", size: args.size ?? "large", mutation: args.mutation ?? "normal",
} as SelectionOptions;
const change = Number(args.change ?? 20);
const generations = Number(args.generations ?? 60);
const seed = Number(args.seed ?? 1);

const controller = new WorldController(startUpScenarioSimulationData);
const sim = evolutionSimulationData(controller, selectionOverrides(options), seed);
sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };

const scores: string[] = [];
let restarts = -1;
let changing = false;
let changed = false;
const finish = () => {
  print(`${JSON.stringify(options)} change ${change} seed ${seed}: ${scores.join(" ")}`);
  process.exit(0);
};
controller.events.addEventListener(WorldEvents.initializeWorld, () => {
  if (changing) return;
  restarts++;
  if (restarts > 0) { scores.push("EXTINCT"); finish(); }
});
controller.events.addEventListener(WorldEvents.endStep, () => {
  // as a click on the page would: between two steps of the loop, not inside one
  if (controller.currentStep === 1 && controller.currentGen === change && !changed) {
    changed = true;
    controller.pause();
    setTimeout(() => {
      changing = true;
      changeWorldObjects(controller, selectionOverrides({ ...options, zone: climateChangeZone(options.zone) }));
      changing = false;
      controller.resume();
    }, 0);
  }
  if (controller.currentStep !== controller.stepsPerGen) return;
  scores.push((controller.currentGen === change ? "|" : "") + measureSelection(controller).survivalPercent.toFixed(0));
  if (controller.currentGen >= generations) finish();
});
controller.startRun(sim);
