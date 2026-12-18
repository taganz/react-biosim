import WorldController from "@/simulation/world/WorldController";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import { startUpScenarioSimulationData } from "@/simulation/startupScenario";
import { runHeadless } from "@/simulation/headless/runHeadless";
import Genome from "@/simulation/creature/brain/Genome";
import { evolutionSimulationData } from "@/simulation/aula/evolutionScenarios";
import { decodeGene } from "@/simulation/creature/brain/buildNetwork";
import {
  GENES_COPIES, GenesChallenge, genesOverrides, measureGenes, mutateRules, RuleGene, ruleToGene, rulesToGenes,
} from "@/simulation/aula/genesScenario";

/*
The classroom page "De los genes al comportamiento" (/aula/genes): the rules the student writes become
genes that drive the sense and action they name, and each challenge can be solved with the genes the
teacher sheet gives, and not with fewer.
*/

const RUN_TIMEOUT = 60000;

/** how many copies of these rules end in the goal of the challenge */
function inGoal(challenge: GenesChallenge, rules: RuleGene[], seed: number): Promise<number> {
  const controller = new WorldController(startUpScenarioSimulationData);
  const sim = evolutionSimulationData(controller, genesOverrides(challenge), seed);
  sim.worldControllerData = { ...sim.worldControllerData, pauseBetweenSteps: 0, pauseBetweenGenerations: 0, immediateSteps: 1000 };
  sim.startGenomes = Array.from({ length: GENES_COPIES }, () => new Genome(rulesToGenes(rules)));
  return new Promise((resolve) => {
    controller.events.addEventListener(WorldEvents.endStep, () => {
      if (controller.currentStep !== controller.stepsPerGen) return;
      controller.pause();
      resolve(measureGenes(controller).inGoal);
    });
    controller.startGeneration(sim);
  });
}

describe("genes and behaviour", () => {
  beforeEach(() => {
    (globalThis as Record<string, unknown>).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("the overrides only use settings that exist", async () => {
    for (const challenge of ["right", "corner", "middle"] as const) {
      const result = await runHeadless({ base: "startup", generations: 1, overrides: genesOverrides(challenge), seed: 1 });
      expect(result.unknownKeys).toEqual([]);
    }
  }, RUN_TIMEOUT);

  test("a rule becomes the gene of its sense and action, and an off rule none", () => {
    const controller = new WorldController(startUpScenarioSimulationData);
    controller.startRun(evolutionSimulationData(controller, genesOverrides("right"), 1), undefined, true, true);
    const { enabledSensors, enabledActions } = controller.simData.worldGenerationsData;
    const gene = ruleToGene({ sensor: "Random", action: "MoveWest", weight: -3 });
    const connection = decodeGene(gene, { sensorCount: enabledSensors.length, actionCount: enabledActions.length, maxNeurons: 1 });
    expect(enabledSensors[connection.sourceId]).toBe("Random");
    expect(enabledActions[connection.sinkId]).toBe("MoveWest");
    expect(connection.weight).toBeCloseTo(-3);
    expect(rulesToGenes([{ sensor: null, action: "MoveNorth", weight: 4 }, { sensor: "Age", action: "MoveSouth", weight: 1 }])).toHaveLength(1);
  });

  test("a mutation changes one thing of one gene that is on", () => {
    const rules: RuleGene[] = [
      { sensor: "Random", action: "MoveEast", weight: 4 },
      { sensor: null, action: "MoveNorth", weight: 2 },
      { sensor: "Age", action: "MoveWest", weight: -1 },
    ];
    for (let i = 0; i < 30; i++) {
      const { rules: next, index } = mutateRules(rules);
      expect(rules[index].sensor).not.toBeNull();
      const changed = next.flatMap((rule, j) => (["sensor", "action", "weight"] as const)
        .filter((key) => rule[key] !== rules[j][key]).map((key) => `${j}.${key}`));
      expect(changed).toHaveLength(1);
    }
    expect(mutateRules([{ sensor: null, action: "MoveNorth", weight: 0 }]).part).toBe("new");
  });

  test("each challenge is solved by the genes of the teacher sheet, and not by fewer", async () => {
    const east = { sensor: "Random", action: "MoveEast", weight: 4 } as const;
    const north = { sensor: "Random", action: "MoveNorth", weight: 4 } as const;
    const west = { sensor: "Random", action: "MoveWest", weight: 4 } as const;
    expect(await inGoal("right", [east], 1)).toBeGreaterThanOrEqual(27);
    expect(await inGoal("corner", [north, west], 1)).toBeGreaterThanOrEqual(20);
    expect(await inGoal("corner", [north], 1)).toBeLessThan(5);
    expect(await inGoal("middle", [
      { sensor: "Random", action: "MoveEast", weight: 2 }, { sensor: "HorizontalPosition", action: "MoveWest", weight: 2 },
    ], 1)).toBeGreaterThanOrEqual(20);
    expect(await inGoal("middle", [east], 1)).toBeLessThan(5);
  }, RUN_TIMEOUT);
});
