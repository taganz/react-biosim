/*
 * Plants in strips of rain (experiments/drought-strips.json, public/drought-strips.sim): runs a .sim
 * file and prints, for every generation, the share of the plants born in each strip that are alive
 * at its last step, before the selection, and the traits of the survivors.
 *
 *   npx tsx experiments/drought-strips.ts [file=public/drought-strips.sim] [generations=100] [seed=1] [every=1]
 *
 * The strips are the rain areas of the map, from left to right; a creature belongs to the strip that
 * covers its cell. "edge" is the driest strip where at least half of the plants survive.
 */
import fs from "fs";
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import deserializeSimulationData from "@/simulation/serialization/formatters/simulationDataSerialization";
import { withDefaultConstants } from "@/simulation/headless/runHeadless";
import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import type Creature from "@/simulation/creature/Creature";

(globalThis as Record<string, unknown>).window = globalThis;
console.log = () => {};
const print = (text: string) => process.stdout.write(text + "\n");

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const file = args.file ?? "public/drought-strips.sim";
const generations = Number(args.generations ?? 100);
const every = Number(args.every ?? 1);

const saved = withDefaultConstants(JSON.parse(fs.readFileSync(file, "utf8")) as SavedSimulationData);
saved.worldControllerData = { ...saved.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
if (args.seed !== undefined) {
  const { rngState: _rngState, ...data } = saved.worldControllerData;
  saved.worldControllerData = { ...data, seed: Number(args.seed) };
}
// the strips: the rain areas, left to right
const strips = saved.worldObjects
  .filter((object) => object.type === "RectangleRainArea")
  .map((object) => object.data as { x: number; width: number; rain: number })
  .sort((a, b) => a.x - b.x);

const controller = new WorldController(startUpScenarioSimulationData);
const sim = deserializeSimulationData(controller, saved);
controller.restartDelay = 0;

const stripOf = (creature: Creature) => {
  const x = (creature.position[0] + 0.5) / controller.size;
  return strips.findIndex((strip) => x >= strip.x && x < strip.x + strip.width);
};
const mean = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : NaN;

print(`${file}; rain of each strip: ${strips.map((s) => s.rain).join(" ")}`);
print("gen  survival % by strip (wet → dry)                      edge  alive  birthMass stamina conn");
let born: number[] = [];
let restarts = -1;
controller.events.addEventListener(WorldEvents.initializeWorld, () => {
  restarts++;
  if (restarts === 0) print(`seed ${controller.seed}`);
  if (restarts > 0) print(`--- extinct, restart ${restarts}`);
  if (restarts > 3) process.exit(1);
});
controller.events.addEventListener(WorldEvents.endStep, () => {
  const creatures = controller.generations.currentCreatures;
  if (controller.currentStep === 1) {
    born = strips.map(() => 0);
    for (const creature of creatures) born[stripOf(creature)]++;
  }
  if (controller.currentStep !== controller.stepsPerGen) return;
  const gen = controller.currentGen;
  if (gen % every === 0 || gen === 1) {
    const alive = creatures.filter((creature) => creature.isAlive);
    const survived = strips.map(() => 0);
    for (const creature of alive) survived[stripOf(creature)]++;
    const percent = survived.map((n, i) => born[i] ? (100 * n) / born[i] : 0);
    let edge = -1;
    percent.forEach((p, i) => { if (p >= 50) edge = i; });
    print(`${String(gen).padStart(3)}  ${percent.map((p) => p.toFixed(0).padStart(4)).join("")}   ${String(edge + 1).padStart(4)}  ${String(alive.length).padStart(5)}  `
      + `${mean(alive.map((c) => c.brain.birthMassFactor)).toFixed(2).padStart(9)} ${mean(alive.map((c) => c.brain.stamina)).toFixed(2).padStart(7)} `
      + `${mean(alive.map((c) => c.brain.thinkCost)).toFixed(4)}`);
  }
  if (gen >= generations) process.exit(0);
});
controller.startRun(sim);
