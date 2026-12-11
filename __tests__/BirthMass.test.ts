import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import Genome, { Gene } from "@/simulation/creature/brain/Genome";
import CreatureBrain from "@/simulation/creature/brain/CreatureBrain";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { ActionName } from "@/simulation/creature/brain/CreatureActions";
import Creature from "@/simulation/creature/Creature";
import CreatureGenus from "@/simulation/creature/CreatureGenus";
import { MutationMode } from "@/simulation/creature/brain/MutationMode";
import { checkWaterSettings } from "@/simulation/water/checkWaterSettings";

const ACTIONS: ActionName[] = [
  "MoveNorth", "MoveSouth", "MoveEast", "MoveWest", "RandomMove", "MoveForward",
  "Photosynthesis", "Reproduction", "Attack",
];

function simulationData(extraActions: ActionName[], metabolismEnabled = false): SimulationData {
  return {
    ...TEST_SIMULATION_DATA,
    worldObjects: [],
    worldControllerData: {
      ...TEST_SIMULATION_DATA.worldControllerData,
      size: 10,
      MASS_AT_BIRTH_PLANT: 1,
      MASS_AT_BIRTH_ATTACK_PLANT: 3,
      MASS_AT_BIRTH_GENE_RANGE: 4,
      MASS_AT_BIRTH_MUTATION_STEP: 0.1,
      MASS_BASAL_CONSUMPTION_PER_BRAIN_PRIMARY: 0.01,
      MASS_BASAL_CONSUMPTION_PER_BRAIN_SIZE: 0.04,
    },
    worldGenerationsData: {
      ...TEST_SIMULATION_DATA.worldGenerationsData,
      enabledActions: [...ACTIONS, ...extraActions],
      metabolismEnabled,
      initialPopulation: 0,
    },
  };
}

const makeWorld = (extraActions: ActionName[] = ["BirthMass"], metabolismEnabled = false) =>
  new WorldController(simulationData(extraActions, metabolismEnabled));

// a gene from the first enabled sensor to an action, with this weight
function geneTo(world: WorldController, action: ActionName, weight: number): Gene {
  return Genome.connectionToGene({
    sourceType: NeuronType.SENSOR, sourceId: 0,
    sinkType: NeuronType.ACTION, sinkId: world.generations.actions.actionNameToId(action), weight,
  });
}

const weightOf = (gene: Gene) => (gene & 65535) / 8192 - 4;

describe("BirthMass", () => {
  test("birthMassFactorFromWeight maps -4..4 to 1/range..range on a log scale, and 1 without a gene", () => {
    const data = { MASS_AT_BIRTH_GENE_RANGE: 4 };
    expect(CreatureBrain.birthMassFactorFromWeight(0, data)).toBe(1);
    expect(CreatureBrain.birthMassFactorFromWeight(4, data)).toBeCloseTo(4);
    expect(CreatureBrain.birthMassFactorFromWeight(-4, data)).toBeCloseTo(0.25);
    expect(CreatureBrain.birthMassFactorFromWeight(2, data)).toBeCloseTo(2);
    expect(CreatureBrain.birthMassFactorFromWeight(null, data)).toBe(1);
    // files saved without the settings: range 4
    expect(CreatureBrain.birthMassFactorFromWeight(-4, {})).toBeCloseTo(0.25);
    // a range below 1 is 1: the gene changes nothing
    expect(CreatureBrain.birthMassFactorFromWeight(3, { MASS_AT_BIRTH_GENE_RANGE: 0.5 })).toBe(1);
    expect(CreatureBrain.birthMassWeightStep({ MASS_AT_BIRTH_GENE_RANGE: 1 })).toBe(0);
  });

  test("the first BirthMass gene multiplies the massAtBirth of the genus and is not a connection", () => {
    const world = makeWorld();
    const plant = world.generations.newCreature([1, 1], true, new Genome([
      geneTo(world, "Photosynthesis", 1), geneTo(world, "BirthMass", 2), geneTo(world, "BirthMass", -4)]));
    expect(plant.genus).toBe("plant");
    expect(plant.massAtBirth).toBeCloseTo(2);
    expect(plant.mass).toBeCloseTo(2);
    expect(plant.brain.birthMassGeneIndexes).toEqual([1, 2]);
    const birthMassId = world.generations.actions.actionNameToId("BirthMass");
    expect(plant.brain.brain.connections.some((c) => c.sinkType === NeuronType.ACTION && c.sinkId === birthMassId)).toBe(false);

    const animal = world.generations.newCreature([2, 2], true, new Genome([
      geneTo(world, "Attack", 1), geneTo(world, "BirthMass", -2)]));
    expect(animal.genus).toBe("animal_small_still");
    expect(animal.massAtBirth).toBeCloseTo(1.5);
  });

  test("the maximum mass follows the massAtBirth of the gene", () => {
    const world = makeWorld(["BirthMass"], true);
    const plant = world.generations.newCreature([1, 1], true, new Genome([
      geneTo(world, "Photosynthesis", 1), geneTo(world, "BirthMass", 2)]));
    const data = world.simData.worldControllerData;
    expect(plant._mass._maxMass).toBeCloseTo(2 * data.MASS_MAX_MULTIPLE_MASS_AT_BIRT);
  });

  test("a genome without a BirthMass gene takes the massAtBirth of its genus", () => {
    const world = makeWorld();
    // as a creature of an older file is restored, without newCreature
    const creature = new Creature(world.generations, [1, 1], false, new Genome([geneTo(world, "Attack", 1)]));
    expect(creature.brain.birthMassFactor).toBe(1);
    expect(creature.massAtBirth).toBe(3);
  });

  test("without the BirthMass action nothing changes", () => {
    const world = makeWorld([]);
    expect(world.generations.traitGeneRules()).toBeUndefined();
    const creature = world.generations.newCreature([1, 1], true, new Genome([geneTo(world, "Attack", 1)]));
    expect(creature.brain.genome.genes.length).toBe(1);
    expect(creature.massAtBirth).toBe(3);
  });

  test("newCreature gives a genome without one a BirthMass gene: weight 0 for a given genome, random for a random one", () => {
    const world = makeWorld();
    const generations = world.generations;
    const rules = generations.traitGeneRules()!;
    const given = generations.newCreature([1, 1], true, new Genome([geneTo(world, "Attack", 1)]));
    expect(given.brain.genome.genes.length).toBe(2);
    expect(given.brain.birthMassGeneIndexes).toEqual([1]);
    expect(given.massAtBirth).toBe(3);
    expect(generations.actions.enabledActionsForGenus("animal")).not.toContain("BirthMass");
    const factors: number[] = [];
    for (let i = 0; i < 100; i++) {
      expect(CreatureGenus.geneArrayForGenus(generations, "plant", 6).some(rules.isTraitGene)).toBe(false);
      const random = generations.newCreature([i % 10, Math.floor(i / 10)], true);
      expect(random.brain.genome.genes.filter(rules.isTraitGene).length).toBe(1);
      factors.push(random.brain.birthMassFactor);
    }
    expect(Math.min(...factors)).toBeLessThan(0.5);
    expect(Math.max(...factors)).toBeGreaterThan(2);
  });

  test("with Stamina and BirthMass the genome keeps exactly one gene of each", () => {
    const world = makeWorld(["Stamina", "BirthMass"]);
    const generations = world.generations;
    const rules = generations.traitGeneRules()!;
    const ids = generations.actions.traitIds();
    const drives = (genome: Genome, id: number) =>
      genome.genes.filter((gene) => Genome.geneToConnection(gene, generations).sinkId === id && rules.isTraitGene(gene)).length;
    const creature = generations.newCreature([1, 1], true, new Genome([geneTo(world, "MoveEast", 1)]));
    expect(drives(creature.brain.genome, ids.Stamina)).toBe(1);
    expect(drives(creature.brain.genome, ids.BirthMass)).toBe(1);
    let genome = creature.brain.genome;
    for (let i = 0; i < 300; i++) {
      genome = genome.clone(true, MutationMode.wholeGene, 8, 1, 0.5, 0.5, rules);
      expect(drives(genome, ids.Stamina)).toBe(1);
      expect(drives(genome, ids.BirthMass)).toBe(1);
      expect(genome.genes.some((gene) => !rules.isTraitGene(gene))).toBe(true);
    }
  });

  test.each([MutationMode.wholeGene, MutationMode.singleBit, MutationMode.singleHexDigit])(
    "with mutation mode %s a mutation changes the factor by at most MASS_AT_BIRTH_MUTATION_STEP", (mode) => {
    const world = makeWorld();
    const rules = world.generations.traitGeneRules()!;
    const factorOf = (genome: Genome) =>
      CreatureBrain.birthMassFactorFromWeight(weightOf(genome.genes.find(rules.isTraitGene)!), { MASS_AT_BIRTH_GENE_RANGE: 4 });
    let genome = new Genome([geneTo(world, "BirthMass", 0), geneTo(world, "MoveEast", 1)]);
    for (let i = 0; i < 500; i++) {
      const before = factorOf(genome);
      genome = genome.clone(true, mode, 6, 1, 0.5, 0, rules);
      expect(genome.genes.filter(rules.isTraitGene).length).toBe(1);
      const ratio = factorOf(genome) / before;
      expect(Math.max(ratio, 1 / ratio)).toBeLessThanOrEqual(1.1 + 1e-3);
    }
    expect(factorOf(genome)).not.toBe(1);
  });

  test("BirthMass genes cost nothing", () => {
    const world = makeWorld(["BirthMass"], true);
    const creature = world.generations.newCreature([1, 1], true, new Genome([
      geneTo(world, "Reproduction", 1), geneTo(world, "MoveEast", 1), geneTo(world, "BirthMass", 1)]));
    expect(creature._mass.genes).toEqual({ primary: 1, stamina: 0, birthMass: 1, detectRadius: 0, other: 1 });
    expect(creature._mass._basalConsumption).toBeCloseTo(0.01 + 0.04);
  });

  test("the water check counts the largest birth mass the gene can give", () => {
    const data = simulationData(["BirthMass"]);
    data.worldGenerationsData.initialPopulation = 10;
    // 100 cells: 3 per creature fits, 12 (3 × range 4) does not
    data.waterData = { ...data.waterData, waterTotalPerCell: 1, waterFirstRainPerCell: 0 };
    expect(checkWaterSettings(data).errors).toEqual([]);
    expect(checkWaterSettings(data).warnings.some((w) => w.includes("up to 120"))).toBe(true);
    data.worldGenerationsData.enabledActions = [...ACTIONS];
    expect(checkWaterSettings(data).warnings.some((w) => w.includes("up to"))).toBe(false);
  });
});
