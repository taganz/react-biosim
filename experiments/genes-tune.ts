/*
 * Runs copies of a genome written as rules (simulation/aula/genesScenario.ts) in a challenge of the
 * classroom page "De los genes al comportamiento" and prints how many end in the goal, for several seeds.
 *
 *   npx tsx experiments/genes-tune.ts challenge=middle rules="Random>MoveEast:4,HorizontalPosition>MoveWest:3" [seeds=1-5]
 */
import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import Genome from "@/simulation/creature/brain/Genome";
import { evolutionSimulationData } from "@/simulation/aula/evolutionScenarios";
import { GenesAction, GenesChallenge, genesOverrides, GENES_COPIES, GenesSensor, measureGenes, RuleGene, rulesToGenes } from "@/simulation/aula/genesScenario";

(globalThis as Record<string, unknown>).window = globalThis;

const args = Object.fromEntries(process.argv.slice(2).map((arg) => [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)]));
const challenge = (args.challenge ?? "right") as GenesChallenge;
const rules: RuleGene[] = (args.rules ?? "").split(",").filter(Boolean).map((text) => {
  const [sensor, rest] = text.split(">");
  const [action, weight] = rest.split(":");
  return { sensor: sensor as GenesSensor, action: action as GenesAction, weight: Number(weight) };
});
const [from, to] = (args.seeds ?? "1-5").split("-").map(Number);

function run(seed: number): Promise<number> {
  return new Promise((resolve) => {
    const controller = new WorldController(startUpScenarioSimulationData);
    const sim = evolutionSimulationData(controller, genesOverrides(challenge), seed);
    sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
    sim.startGenomes = Array.from({ length: GENES_COPIES }, () => new Genome(rulesToGenes(rules)));
    controller.events.addEventListener(WorldEvents.endStep, () => {
      if (controller.currentStep !== controller.stepsPerGen) return;
      controller.pause();
      resolve(measureGenes(controller).inGoal);
    });
    controller.startGeneration(sim);
  });
}

(async () => {
  const results: number[] = [];
  for (let seed = from; seed <= to; seed++) results.push(await run(seed));
  console.log(`${challenge} ${args.rules}: ${results.join(" ")} of ${GENES_COPIES}`);
  process.exit(0);
})();
