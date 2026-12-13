import fs from "fs";
import path from "path";
import WorldController from "@/simulation/world/WorldController";
import Genome from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { NO_TRAITS, buildNetworkFromGenes, decodeGene } from "@/simulation/creature/brain/buildNetwork";
import {
  MAX_WEIGHT, addGene, addNeuron, addTraitGene, describeGenome, editorContext, encodeGene, freeNeuronId, geneToHex, genusOfGenes,
  parseGenomeText, removeAction, removeGeneAt, removeNeuron, removeSensor, setGeneWeight,
} from "@/simulation/creature/brain/genomeEditing";
import deserializeSimulationData, { serializeSimulationData } from "@/simulation/serialization/formatters/simulationDataSerialization";
import { computeSpeciesId } from "@/simulation/creature/speciesId";
import { setSeed } from "@/simulation/helpers/random";
import { TEST_SIMULATION_DATA } from "./support/testSimulationData";

const { SENSOR, ACTION, NEURON } = NeuronType;

describe("buildNetworkFromGenes", () => {
  beforeEach(() => {
    (globalThis as any).window = globalThis;
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test("builds the same network as a creature", () => {
    setSeed(7);
    const worldController = new WorldController(TEST_SIMULATION_DATA);
    worldController.startRun(TEST_SIMULATION_DATA);
    worldController.pause();
    const context = editorContext(TEST_SIMULATION_DATA.worldGenerationsData);
    for (const creature of worldController.generations.currentCreatures.slice(0, 50)) {
      const built = buildNetworkFromGenes(creature.brain.genome.genes, context.counts, context.traitIds);
      expect(built.network.connections).toEqual(creature.brain.brain.connections);
      // the outputs are the state of a brain that may have run already: compare which neurons are driven
      expect(built.network.neurons.map((neuron) => neuron.driven)).toEqual(creature.brain.brain.neurons.map((neuron) => neuron.driven));
      expect(built.traits.Stamina.geneIndexes).toEqual(creature.brain.staminaGeneIndexes);
    }
  });

  test("tells the gene of each connection and the number of each neuron", () => {
    const counts = { sensorCount: 3, actionCount: 2, maxNeurons: 5 };
    const genes = [
      encodeGene({ sourceType: SENSOR, sourceId: 1, sinkType: NEURON, sinkId: 4, weight: 1 }),
      encodeGene({ sourceType: SENSOR, sourceId: 0, sinkType: NEURON, sinkId: 2, weight: 1 }), // N2 has no output: pruned
      encodeGene({ sourceType: NEURON, sourceId: 4, sinkType: ACTION, sinkId: 1, weight: -2 }),
    ];
    const built = buildNetworkFromGenes(genes, counts, NO_TRAITS);
    expect(built.neuronGeneIds).toEqual([4]);
    expect(built.connectionGeneIndexes).toEqual([0, 2]);
    expect(built.network.connections[1]).toMatchObject({ sourceType: NEURON, sourceId: 0, sinkId: 1, weight: -2 });
  });
});

describe("genome editing", () => {
  const context = editorContext(TEST_SIMULATION_DATA.worldGenerationsData);
  const sensorToAction = (sourceId: number, sinkId: number, weight = 1) =>
    encodeGene({ sourceType: SENSOR, sourceId, sinkType: ACTION, sinkId, weight });

  test("a gene decodes to the connection it was made from", () => {
    const connection = { sourceType: SENSOR, sourceId: 2, sinkType: NEURON, sinkId: 3, weight: -1.25 };
    expect(decodeGene(encodeGene(connection), context.counts)).toEqual(connection);
  });

  test("weights are kept between -4 and almost 4", () => {
    const gene = sensorToAction(0, 0, 10);
    expect(decodeGene(gene, context.counts).weight).toBe(MAX_WEIGHT);
    expect(decodeGene(setGeneWeight([gene], 0, -9)[0], context.counts).weight).toBe(-4);
    const changed = decodeGene(setGeneWeight([gene], 0, 0.5)[0], context.counts);
    expect(changed).toMatchObject({ sourceId: 0, sinkId: 0, weight: 0.5 });
  });

  test("removes the connections of a sensor, an action or a neuron, but never every gene", () => {
    const genes = [
      sensorToAction(0, 1),
      sensorToAction(1, 1),
      encodeGene({ sourceType: SENSOR, sourceId: 0, sinkType: NEURON, sinkId: 3, weight: 1 }),
      encodeGene({ sourceType: NEURON, sourceId: 3, sinkType: ACTION, sinkId: 0, weight: 1 }),
    ];
    expect(removeSensor(genes, context, 0)).toEqual([genes[1], genes[3]]);
    expect(removeAction(genes, context, 1)).toEqual([genes[2], genes[3]]);
    expect(removeNeuron(genes, context, 3)).toEqual([genes[0], genes[1]]);
    expect(removeGeneAt([genes[0]], context, 0)).toBeNull();
  });

  test("adds a neuron with the lowest free number between a source and a target", () => {
    const genes = [encodeGene({ sourceType: SENSOR, sourceId: 0, sinkType: NEURON, sinkId: 0, weight: 1 })];
    expect(freeNeuronId(genes, context)).toBe(1);
    const result = addNeuron(genes, context, { type: SENSOR, id: 2 }, { type: ACTION, id: 1 }, 2, -1)!;
    expect(result.neuronId).toBe(1);
    const view = describeGenome(result.genes, context);
    expect(view.neuronLabels).toEqual(["N1"]);
    expect(view.rows.map((row) => row.role)).toEqual(["pruned", "connection", "connection"]);
  });

  test("a new connection reaches the network", () => {
    const view = describeGenome(addGene([sensorToAction(0, 0)], { sourceType: SENSOR, sourceId: 1, sinkType: ACTION, sinkId: 1, weight: 3 }), context);
    expect(view.built.network.connections).toHaveLength(2);
  });

  test("adds a missing Stamina or BirthMass gene, only once and only when the action is enabled", () => {
    expect(addTraitGene([sensorToAction(0, 0)], context, "Stamina")).toBeNull();
    const data = TEST_SIMULATION_DATA.worldGenerationsData;
    const withTraits = editorContext({ ...data, enabledActions: [...data.enabledActions, "Stamina", "BirthMass"] });
    let genes = addTraitGene([sensorToAction(0, 0)], withTraits, "Stamina")!;
    genes = addTraitGene(genes, withTraits, "BirthMass")!;
    const view = describeGenome(genes, withTraits);
    expect(view.rows.map((row) => row.role)).toEqual(["connection", "stamina", "birthMass"]);
    expect(view.built.traits.Stamina.weight).toBe(0);
    expect(view.built.traits.BirthMass.weight).toBe(0);
    expect(addTraitGene(genes, withTraits, "Stamina")).toBeNull();
    expect(addTraitGene(genes, withTraits, "BirthMass")).toBeNull();
  });

  test("gives the genus of a genome, with its size and mobility", () => {
    const withAnimals = editorContext(
      { enabledSensors: ["Random"], enabledActions: ["MoveNorth", "Attack", "BirthMass"], maxNumberNeurons: 1 },
      { MASS_AT_BIRTH_GENE_RANGE: 4, ANIMAL_LARGE_BIRTH_FACTOR: 2 }
    );
    const id = (name: string) => withAnimals.actions.enabledActions.indexOf(name as never);
    const attack = sensorToAction(0, id("Attack"));
    const move = sensorToAction(0, id("MoveNorth"));
    const large = sensorToAction(0, id("BirthMass"), MAX_WEIGHT);
    expect(genusOfGenes([attack], withAnimals)).toBe("animal_small_still");
    expect(genusOfGenes([attack, move], withAnimals)).toBe("animal_small_mobile");
    expect(genusOfGenes([attack, large], withAnimals)).toBe("animal_large_still");
    expect(genusOfGenes([attack, move, large], withAnimals)).toBe("animal_large_mobile");
    expect(genusOfGenes([move], withAnimals)).toBe("unknown");
    expect(genusOfGenes([attack, move, large], withAnimals)).toBe(describeGenome([attack, move, large], withAnimals).genus);
  });

  test("reads genomes copied in hexadecimal or as JSON", () => {
    const genes = [sensorToAction(0, 1, -3), sensorToAction(2, 0, 2)];
    const hex = new Genome(genes).toHexadecimalString();
    expect(parseGenomeText(hex)).toEqual(genes);
    expect(genes.map(geneToHex).join(" ")).toBe(hex);
    expect(parseGenomeText(JSON.stringify(genes.map((gene) => gene >>> 0)))).toEqual(genes);
    expect(parseGenomeText(JSON.stringify({ name: "x", genome: genes }))).toEqual(genes);
    expect(() => parseGenomeText("hello")).toThrow();
  });
});
