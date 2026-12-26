/*
 * Writes the built-in classroom scenario (simulation/aula/aulaScenario.ts) to
 * public/aula/escenario.sim, the base the /aula/ecosistema page loads.
 *
 *   npx tsx experiments/aula-build.ts [out=public/aula/escenario.sim] [tuning='{"worldControllerData":{...}}']
 *
 * To tune it, open the file in the app (Files -> Load), change the settings, and save it back over
 * public/aula/escenario.sim (Files -> Save). Running this script again overwrites those changes.
 */
import fs from "node:fs";
import path from "node:path";
import WorldController from "@/simulation/world/WorldController";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { aulaBuiltInBase } from "@/simulation/aula/aulaScenario";

(globalThis as Record<string, unknown>).window = globalThis;

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const out = path.resolve(args.out ?? "public/aula/escenario.sim");
const tuning = args.tuning ? JSON.parse(args.tuning) : undefined;

const base = aulaBuiltInBase(new WorldController(startUpScenarioSimulationData), tuning);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(base, null, 2) + "\n");
console.log(`Wrote ${out}`);
process.exit(0);
