import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import Genome, { Gene } from "@/simulation/creature/brain/Genome";
import CreatureBrain, { OSCILLATOR_BASE_PERIOD } from "@/simulation/creature/brain/CreatureBrain";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { ActionName } from "@/simulation/creature/brain/CreatureActions";
import { SensorName } from "@/simulation/creature/brain/CreatureSensors";
import Creature from "@/simulation/creature/Creature";
import { MutationMode } from "@/simulation/creature/brain/MutationMode";

const ACTIONS: ActionName[] = [
  "MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward",
  "Photosynthesis", "Reproduction", "Attack",
];
const SENSORS: SensorName[] = ["HorizontalPosition", "Oscillator"];

function simulationData(extraActions: ActionName[]): SimulationData {
  return {
    ...TEST_SIMULATION_DATA,
    worldObjects: [],
    worldControllerData: {
      ...TEST_SIMULATION_DATA.worldControllerData,
      size: 10,
      OSCILLATOR_PERIOD_GENE_RANGE: 4,
      OSCILLATOR_PERIOD_MUTATION_STEP: 0.1,
    },
    worldGenerationsData: {
      ...TEST_SIMULATION_DATA.worldGenerationsData,
      enabledSensors: SENSORS,
      enabledActions: [...ACTIONS, ...extraActions],
      metabolismEnabled: false,
      initialPopulation: 0,
    },
  };
}

const makeWorld = (extraActions: ActionName[] = ["OscillatorPeriod"]) => new WorldController(simulationData(extraActions));

// a gene from the first enabled sensor to an action, with this weight
function geneTo(world: WorldController, action: ActionName, weight: number): Gene {
  return Genome.connectionToGene({
    sourceType: NeuronType.SENSOR, sourceId: 0,
    sinkType: NeuronType.ACTION, sinkId: world.generations.actions.actionNameToId(action), weight,
  });
}

const weightOf = (gene: Gene) => (gene & 65535) / 8192 - 4;

// the value of the Oscillator sensor of a creature at this step
function oscillator(world: WorldController, creature: Creature, step: number): number {
  world.currentStep = step;
  return world.generations.sensors.calculateOutputs(creature)[SENSORS.indexOf("Oscillator")];
}

describe("OscillatorPeriod", () => {
  test("oscillatorPeriodFactorFromWeight maps -4..4 to 1/range..range on a log scale, and 1 without a gene", () => {
    const data = { OSCILLATOR_PERIOD_GENE_RANGE: 4 };
    expect(CreatureBrain.oscillatorPeriodFactorFromWeight(0, data)).toBe(1);
    expect(CreatureBrain.oscillatorPeriodFactorFromWeight(4, data)).toBeCloseTo(4);
    expect(CreatureBrain.oscillatorPeriodFactorFromWeight(-4, data)).toBeCloseTo(0.25);
    expect(CreatureBrain.oscillatorPeriodFactorFromWeight(2, data)).toBeCloseTo(2);
    expect(CreatureBrain.oscillatorPeriodFactorFromWeight(null, data)).toBe(1);
    // files saved without the settings: range 4
    expect(CreatureBrain.oscillatorPeriodFactorFromWeight(-4, {})).toBeCloseTo(0.25);
    // a range below 1 is 1: the gene changes nothing
    expect(CreatureBrain.oscillatorPeriodFactorFromWeight(3, { OSCILLATOR_PERIOD_GENE_RANGE: 0.5 })).toBe(1);
    expect(CreatureBrain.oscillatorPeriodWeightStep({ OSCILLATOR_PERIOD_GENE_RANGE: 1 })).toBe(0);
    // a step of 0.1 multiplies the factor by 1.1
    const step = CreatureBrain.oscillatorPeriodWeightStep({ OSCILLATOR_PERIOD_GENE_RANGE: 4, OSCILLATOR_PERIOD_MUTATION_STEP: 0.1 });
    expect(CreatureBrain.oscillatorPeriodFactorFromWeight(step, data)).toBeCloseTo(1.1);
  });

  test("the first OscillatorPeriod gene sets the period of the Oscillator sensor and is not a connection", () => {
    const world = makeWorld();
    const creature = world.generations.newCreature([1, 1], true, new Genome([
      geneTo(world, "RandomMove", 1), geneTo(world, "OscillatorPeriod", 2), geneTo(world, "OscillatorPeriod", -4)]));
    expect(creature.brain.oscillatorPeriodGeneIndexes).toEqual([1, 2]);
    expect(creature.brain.oscillatorPeriodFactor).toBeCloseTo(2);
    expect(creature.brain.oscillatorPeriod).toBeCloseTo(2 * OSCILLATOR_BASE_PERIOD);
    const id = world.generations.actions.actionNameToId("OscillatorPeriod");
    expect(creature.brain.brain.connections.some((c) => c.sinkType === NeuronType.ACTION && c.sinkId === id)).toBe(false);

    // a quarter of its period: the top of the wave
    const quarter = Math.round(creature.brain.oscillatorPeriod / 4);
    expect(oscillator(world, creature, quarter)).toBeCloseTo((Math.sin(quarter / 20) + 1) / 2);
    expect(oscillator(world, creature, quarter)).toBeGreaterThan(0.99);
  });

  test("weight 0, or no action, gives the Oscillator it had before: (sin(step / 10) + 1) / 2", () => {
    for (const world of [makeWorld([]), makeWorld()]) {
      const creature = world.generations.newCreature([1, 1], false, new Genome([geneTo(world, "RandomMove", 1)]));
      expect(creature.brain.oscillatorPeriodFactor).toBe(1);
      for (const step of [1, 7, 16, 63, 100]) {
        expect(oscillator(world, creature, step)).toBe((Math.sin(step / 10) + 1) / 2);
      }
    }
  });

  test("a genome without one gets an OscillatorPeriod gene: weight 0 for a given genome, random for a random one", () => {
    const world = makeWorld();
    const given = world.generations.newCreature([1, 1], true, new Genome([geneTo(world, "RandomMove", 1)]));
    expect(given.brain.oscillatorPeriodGeneIndexes).toEqual([1]);
    expect(weightOf(given.brain.genome.genes[1])).toBe(0);
    expect(given.brain.oscillatorPeriodFactor).toBe(1);

    const random = world.generations.newCreature([2, 2], true);
    expect(random.brain.oscillatorPeriodGeneIndexes.length).toBe(1);
  });

  test("cloning keeps exactly one OscillatorPeriod gene and mutates only its weight, by at most the step", () => {
    const world = makeWorld();
    world.generations.mutationMode = MutationMode.wholeGene;
    const rules = world.generations.traitGeneRules();
    expect(rules).toBeDefined();
    const gene = geneTo(world, "OscillatorPeriod", 1);
    expect(rules!.isTraitGene(gene)).toBe(true);
    expect(rules!.isTraitGene(geneTo(world, "RandomMove", 1))).toBe(false);
    const maxStep = CreatureBrain.oscillatorPeriodWeightStep(world.simData.worldControllerData);
    for (let i = 0; i < 50; i++) {
      const mutated = rules!.mutateTraitGene(gene);
      expect(mutated >>> 16).toBe(gene >>> 16);
      expect(Math.abs(weightOf(mutated) - 1)).toBeLessThanOrEqual(maxStep + 1 / 8192);
    }
  });
});
