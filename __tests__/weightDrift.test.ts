import WorldController from "@/simulation/world/WorldController";
import { SimulationData } from "@/simulation/SimulationData";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";
import { selectPopulationStrategy } from "@/simulation/generations/population/populationStrategyOptions";
import Genome from "@/simulation/creature/brain/Genome";
import { MutationMode } from "@/simulation/creature/brain/MutationMode";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import SelectionMethod from "@/simulation/generations/selection/SelectionMethod";
import { random, setSeed } from "@/simulation/helpers/random";
import {
  geneWeight, MAX_GENE_WEIGHT, sameConnection, shiftGeneWeight, withinWeightThreshold,
} from "@/simulation/creature/brain/geneWeight";
import { speciesOfChild } from "@/simulation/creature/speciesId";
import serializeSpecies, { deserializeSpecies } from "@/simulation/serialization/formatters/speciesSerialization";

/* Weight drift: a child may have the weight of one gene moved a small step, and with a Species
   weight threshold it keeps its parent's species while its weights stay close to the species' genome */

const gene = (sourceId: number, sinkId: number, weight: number) =>
  Genome.connectionToGene({ sourceType: NeuronType.SENSOR, sourceId, sinkType: NeuronType.ACTION, sinkId, weight });

const GENES = [gene(0, 0, 1), gene(1, 2, -1), gene(3, 4, 2)];

describe("gene weights", () => {
  test("shifting a weight keeps the connection and clamps to -4..4", () => {
    const g = gene(5, 3, 1);
    const shifted = shiftGeneWeight(g, 0.5);
    expect(sameConnection(g, shifted)).toBe(true);
    expect(geneWeight(shifted)).toBeCloseTo(1.5, 3);
    expect(geneWeight(shiftGeneWeight(g, 10))).toBe(MAX_GENE_WEIGHT);
    expect(geneWeight(shiftGeneWeight(g, -10))).toBe(-4);
  });

  test("within the threshold: only weights, each by less than it, and never trait genes", () => {
    const drifted = [shiftGeneWeight(GENES[0], 0.4), GENES[1], shiftGeneWeight(GENES[2], -0.4)];
    expect(withinWeightThreshold(drifted, GENES, 0.5)).toBe(true);
    expect(withinWeightThreshold(drifted, GENES, 0.4)).toBe(false);
    // 0 never: any change is a new species
    expect(withinWeightThreshold(drifted, GENES, 0)).toBe(false);
    // another connection, or another length
    expect(withinWeightThreshold([gene(0, 1, 1), GENES[1], GENES[2]], GENES, 8)).toBe(false);
    expect(withinWeightThreshold(GENES.slice(0, 2), GENES, 8)).toBe(false);
    // a trait gene must be equal
    expect(withinWeightThreshold(drifted, GENES, 0.5, (g) => g === GENES[0])).toBe(false);
  });
});

describe("Genome.clone with weight drift", () => {
  beforeEach(() => setSeed(42));

  const clone = (genome: Genome, probability: number, step = 0.25, isTrait?: (g: number) => boolean) =>
    genome.clone(true, MutationMode.wholeGene, 10, 0, 0, 0.5,
      isTrait ? { isTraitGene: isTrait, mutateTraitGene: (g) => g } : undefined, { probability, step });

  test("moves the weight of one gene by at most the step", () => {
    for (let i = 0; i < 50; i++) {
      const child = clone(new Genome(GENES.slice()), 1, 0.25).genes;
      const changed = child.map((g, j) => g !== GENES[j]).filter(Boolean).length;
      expect(changed).toBeLessThanOrEqual(1);
      child.forEach((g, j) => {
        expect(sameConnection(g, GENES[j])).toBe(true);
        expect(Math.abs(geneWeight(g) - geneWeight(GENES[j]))).toBeLessThanOrEqual(0.25 + 1 / 8192);
      });
    }
  });

  test("never moves a trait gene", () => {
    for (let i = 0; i < 50; i++) {
      const child = clone(new Genome(GENES.slice()), 1, 1, (g) => g === GENES[0]).genes;
      expect(child[0]).toBe(GENES[0]);
    }
  });

  test("with probability 0 it draws no random number, so seeded runs repeat", () => {
    // the same settings as clone() here, without weight drift
    setSeed(7);
    new Genome(GENES.slice()).clone(true, MutationMode.wholeGene, 10, 0, 0, 0.5);
    const plain = random();
    setSeed(7);
    clone(new Genome(GENES.slice()), 0);
    expect(random()).toBe(plain);
  });
});

describe("species with a weight threshold", () => {
  const parentOf = (genes: number[], speciesGenes: number[] = genes) => ({
    speciesId: "aaaa", speciesParentId: null, brain: { genome: { genes } }, speciesGenes,
  });

  test("a child close to the species' genome keeps the species", () => {
    const child = [shiftGeneWeight(GENES[0], 0.3), GENES[1], GENES[2]];
    expect(speciesOfChild(child, parentOf(GENES), { threshold: 0.5 }).speciesId).toBe("aaaa");
    expect(speciesOfChild(child, parentOf(GENES), { threshold: 0 }).speciesId).not.toBe("aaaa");
    expect(speciesOfChild(child, parentOf(GENES)).speciesId).not.toBe("aaaa");
  });

  test("the drift adds up from the species' genome, not from the parent", () => {
    // the parent already drifted 0.3 from the species; the child 0.3 more: 0.6 from the species
    const parent = [shiftGeneWeight(GENES[0], 0.3), GENES[1], GENES[2]];
    const child = [shiftGeneWeight(parent[0], 0.3), GENES[1], GENES[2]];
    const lineage = speciesOfChild(child, parentOf(parent, GENES), { threshold: 0.5 });
    expect(lineage.speciesId).not.toBe("aaaa");
    expect(lineage.speciesParentId).toBe("aaaa");
  });
});

describe("weight drift in a world", () => {
  beforeEach(() => {
    setSeed(1234);
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  function newWorld(threshold: number): WorldController {
    const simulationData: SimulationData = {
      ...TEST_SIMULATION_DATA,
      constants: {
        ...TEST_SIMULATION_DATA.constants,
        POPULATION_DEFAULT_SPECIES: [{ name: "drifter", genome: GENES }],
      },
      worldControllerData: { ...TEST_SIMULATION_DATA.worldControllerData, size: 40 },
      worldGenerationsData: {
        ...TEST_SIMULATION_DATA.worldGenerationsData,
        populationStrategy: selectPopulationStrategy("DefaultSpeciesPopulation"),
        initialPopulation: 30,
        mutationProbability: 0,
        geneInsertionDeletionProbability: 0,
        weightDriftProbability: 1,
        weightDriftStep: 0.1,
        speciesWeightThreshold: threshold,
      },
      worldObjects: [],
    };
    const worldController = new WorldController(simulationData);
    worldController.currentGen = 1;
    return worldController;
  }

  const nextGeneration = (worldController: WorldController) => {
    const generations = worldController.generations;
    const survivors = generations.currentCreatures.slice();
    generations.selectionMethod = {
      name: "Test", shouldResetLastCreatureIdCreatedEveryGeneration: false,
      getSurvivors: () => ({ survivors, fitnessMaxValue: 0 }),
    } as unknown as SelectionMethod;
    worldController.currentGen++;
    generations.selectionAndRepopulate();
  };

  test("with a large threshold the drifted children stay in one species, with its genome", () => {
    const worldController = newWorld(8);
    const generations = worldController.generations;
    generations.populate();
    const speciesId = generations.currentCreatures[0].speciesId;
    nextGeneration(worldController);
    nextGeneration(worldController);
    const creatures = generations.currentCreatures;
    expect(creatures.length).toBeGreaterThan(0);
    expect(creatures.every((creature) => creature.speciesId === speciesId)).toBe(true);
    expect(creatures.some((creature) => creature.brain.genome.genes.some((g, i) => g !== GENES[i]))).toBe(true);
    expect(creatures.every((creature) => creature.speciesGenes.every((g, i) => g === GENES[i]))).toBe(true);
    expect(generations.speciesRegistry.get(speciesId)!.genome.genes).toEqual(GENES);
  });

  test("all the creatures of a species have its colour, also with drifted weights", () => {
    const worldController = newWorld(8);
    const generations = worldController.generations;
    generations.populate();
    nextGeneration(worldController);
    nextGeneration(worldController);
    const creatures = generations.currentCreatures;
    expect(creatures.some((creature) => creature.brain.genome.genes.some((g, i) => g !== GENES[i]))).toBe(true);
    for (const mode of ["genome", "trophicLevel", "greenPlants"] as const) {
      generations.phenotypeColorMode = mode;
      expect(new Set(creatures.map((creature) => creature.getColor())).size).toBe(1);
    }
    expect(new Set(creatures.map((creature) => creature.genomeColorCode))).toEqual(new Set([new Genome(GENES).getHexColor()]));
  });

  test("with threshold 0 every drifted child is a new species", () => {
    const worldController = newWorld(0);
    const generations = worldController.generations;
    generations.populate();
    const speciesId = generations.currentCreatures[0].speciesId;
    nextGeneration(worldController);
    const drifted = generations.currentCreatures.filter((creature) => creature.brain.genome.genes.some((g, i) => g !== GENES[i]));
    expect(drifted.length).toBeGreaterThan(0);
    expect(drifted.every((creature) => creature.speciesId !== speciesId)).toBe(true);
    expect(drifted.every((creature) => creature.speciesGenes === creature.brain.genome.genes)).toBe(true);
  });

  test("saving keeps the genes of each creature and the genome of its species", () => {
    const worldController = newWorld(8);
    const generations = worldController.generations;
    generations.populate();
    nextGeneration(worldController);
    const saved = serializeSpecies(worldController);
    expect(saved.length).toBe(1);
    expect(saved[0].genes).toEqual(GENES);
    expect(saved[0].creatures.some((creature) => creature.genes !== undefined)).toBe(true);
    const loaded = deserializeSpecies(worldController, JSON.parse(JSON.stringify(saved))).flatMap((species) => species.creatures);
    const byPosition = new Map(generations.currentCreatures.map((creature) => [creature.position.join(","), creature]));
    for (const creature of loaded) {
      const original = byPosition.get(creature.position.join(","))!;
      expect(creature.brain.genome.genes).toEqual(original.brain.genome.genes);
      expect([...creature.speciesGenes]).toEqual(GENES);
    }
  });
});
