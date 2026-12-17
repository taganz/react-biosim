/*
 * Where the living things of /aula/oasis are: inside or outside the oases, every 200 steps.
 *   npx tsx experiments/oasis-where.ts [oases=one] [life=plants] [steps=1000] [seed=1]
 */
import fs from "node:fs";
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { readAulaBase } from "@/simulation/aula/aulaScenario";
import { OASIS_TUNING, oasesOf, OasisOptions, oasisSimulationData } from "@/simulation/aula/oasisScenario";

(globalThis as Record<string, unknown>).window = globalThis;
const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const options = { oases: args.oases ?? "large", life: args.life ?? "plants" } as OasisOptions;
if (args.upkeep) OASIS_TUNING.plantUpkeep = Number(args.upkeep);
if (args.seed_d) OASIS_TUNING.seedDistance = Number(args.seed_d);
const steps = Number(args.steps ?? 1000);
const controller = new WorldController(startUpScenarioSimulationData);
const base = readAulaBase(fs.readFileSync("public/aula/escenario.sim", "utf8"));
const sim = oasisSimulationData(controller, base, options, Number(args.seed ?? 1));
sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, immediateSteps: 1000 };
let n = 0;
controller.events.addEventListener(WorldEvents.endStep, () => {
  if (++n % 200 !== 0) return;
  const size = controller.size;
  const oases = oasesOf(options.oases);
  let inside = 0, outside = 0, massIn = 0, massOut = 0, wetOut = 0, wet = 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const w = controller.grid.cell(x, y).water;
    if (w > 0) { wet++; if (!oases.some((o) => Math.hypot((x + 0.5) / size - o.x, (y + 0.5) / size - o.y) <= o.diameter / 2)) wetOut++; }
  }
  const cells = new Set<string>();
  for (const c of controller.generations.currentCreatures) if (c.isAlive) {
    const [x, y] = c.position;
    cells.add(x + "," + y);
    const ok = oases.some((o) => Math.hypot((x + 0.5) / size - o.x, (y + 0.5) / size - o.y) <= o.diameter / 2);
    if (ok) { inside++; massIn += c.mass; } else { outside++; massOut += c.mass; }
  }
  console.log(n, "size", size, "inside", inside, "outside", outside, "cells", cells.size, "mass in/out", (massIn / inside).toFixed(2), (massOut / outside).toFixed(2), "wet cells", wet, "wet outside", wetOut);
  if (n >= steps) process.exit(0);
});
controller.startRun(sim);
