import { Gene } from "./Genome";
import { Network } from "./Network";
import Connection, { ConnectionType } from "./Connection";
import Neuron, { NeuronType } from "./Neuron";
import NeuronNode from "./NeuronNode";

export const initialNeuronOutput = 0.5;

/** the numbers a gene is decoded with: ids are taken modulo these */
export type GeneCounts = {
  /** sensor neurons of the network: the enabled sensors */
  sensorCount: number;
  /** enabled actions */
  actionCount: number;
  /** Max neurons */
  maxNeurons: number;
};

/** a gene as a connection; the ids are positions in the enabled lists or neuron numbers */
export function decodeGene(gene: Gene, counts: GeneCounts): ConnectionType {
  const connection = {
    sourceType: (gene >> 31) & 1,
    sourceId: (gene >> 24) & 127,
    sinkType: (gene >> 23) & 1,
    sinkId: (gene >> 16) & 127,
    weight: (gene & 65535) / 8192 - 4,
  };
  // Renumber the ids: from a random number to one of the available options
  connection.sourceId %= connection.sourceType === NeuronType.SENSOR ? counts.sensorCount : counts.maxNeurons;
  connection.sinkId %= connection.sinkType === NeuronType.ACTION ? counts.actionCount : counts.maxNeurons;
  return connection;
}

/**
 * Actions whose genes are not connections but traits read once at birth: the weight of the
 * first gene that drives one gives its value (see CreatureBrain). Always in this order
 */
export type TraitName = "Stamina" | "BirthMass" | "DetectRadius" | "OscillatorPeriod";
export const TRAIT_NAMES: readonly TraitName[] = ["Stamina", "BirthMass", "DetectRadius", "OscillatorPeriod"];
export const isTraitAction = (name: string): boolean => (TRAIT_NAMES as readonly string[]).includes(name);
/** the enabled id of each trait action, -1 when it is not enabled */
export type TraitIds = Record<TraitName, number>;
export const NO_TRAITS: TraitIds = { Stamina: -1, BirthMass: -1, DetectRadius: -1, OscillatorPeriod: -1 };
export type TraitGenes = {
  /** weight of the first gene that drives the trait, null if there is none */
  weight: number | null;
  /** positions in the genome of the genes that drive it */
  geneIndexes: number[];
};

export type BuiltNetwork = {
  network: Network;
  /** the genes of each trait action; they are not connections */
  traits: Record<TraitName, TraitGenes>;
  /** for each connection of the network, the position in the genome of its gene */
  connectionGeneIndexes: number[];
  /** for each neuron of the network, its number in the genes (before renumbering) */
  neuronGeneIds: number[];
};

/**
 * The network a genome builds, as a creature builds its brain at birth: genes become
 * connections, the genes of trait actions (Stamina, BirthMass, DetectRadius, OscillatorPeriod) are left out, neurons without
 * outputs (or that only feed themselves) are deleted with their inputs, and the neurons left
 * are renumbered from 0. traitIds are the enabled ids of the trait actions (-1: not enabled).
 */
export function buildNetworkFromGenes(genes: readonly Gene[], counts: GeneCounts, traitIds: TraitIds): BuiltNetwork {
  // Create connections from genes, with the position of each gene
  const connections: Connection[] = [];
  const geneIndexes: number[] = [];
  // trait genes are not connections: the first one of each trait gives its value and all are left out
  const traits: Record<TraitName, TraitGenes> = {
    Stamina: { weight: null, geneIndexes: [] },
    BirthMass: { weight: null, geneIndexes: [] },
    DetectRadius: { weight: null, geneIndexes: [] },
    OscillatorPeriod: { weight: null, geneIndexes: [] },
  };
  for (let geneIdx = 0; geneIdx < genes.length; geneIdx++) {
    const connection = decodeGene(genes[geneIdx], counts);
    if (connection.sinkType === NeuronType.ACTION) {
      const trait = connection.sinkId === traitIds.Stamina ? traits.Stamina
        : connection.sinkId === traitIds.BirthMass ? traits.BirthMass
        : connection.sinkId === traitIds.DetectRadius ? traits.DetectRadius
        : connection.sinkId === traitIds.OscillatorPeriod ? traits.OscillatorPeriod : null;
      if (trait) {
        if (trait.weight === null) trait.weight = connection.weight;
        trait.geneIndexes.push(geneIdx);
        continue;
      }
    }
    connections.push(new Connection(connection.sourceType, connection.sourceId,
      connection.sinkType, connection.sinkId, connection.weight));
    geneIndexes.push(geneIdx);
  }

  // Build a map of neurons. We won't include sensor or action neurons
  const nodeMap: Map<number, NeuronNode> = new Map();
  for (const connection of connections) {
    if (connection.sinkType === NeuronType.NEURON) {
      let node = nodeMap.get(connection.sinkId);
      if (!node) {
        node = new NeuronNode();
        nodeMap.set(connection.sinkId, node);
      }
      if (connection.sourceType == NeuronType.NEURON && connection.sourceId == connection.sinkId) {
        node.numSelfInputs++;
      } else {
        node.numInputsFromSensorsOrOtherNeurons++;
      }
    }

    if (connection.sourceType === NeuronType.NEURON) {
      let node = nodeMap.get(connection.sourceId);
      if (!node) {
        node = new NeuronNode();
        nodeMap.set(connection.sourceId, node);
      }
      node.numOutputs++;
    }
  }

  // Delete useless neurons
  let allDone = false;
  while (!allDone) {
    allDone = true;
    for (const [id, neuronNode] of nodeMap) {
      // Look for neurons with zero outputs, or neurons that only feed itself
      if (neuronNode.numOutputs === neuronNode.numSelfInputs) {
        allDone = false;
        // Find and remove connections from sensors or other neurons
        for (let connectionIdx = connections.length - 1; connectionIdx >= 0; connectionIdx--) {
          const connection = connections[connectionIdx];
          if (connection.sinkType == NeuronType.NEURON && connection.sinkId == id) {
            // See if there's a neuron sourcing this connection
            if (connection.sourceType == NeuronType.NEURON) {
              // Decrement the neuron's numOutputs:
              (<NeuronNode>nodeMap.get(connection.sourceId)).numOutputs--;
            }
            // Remove the connection
            connections.splice(connectionIdx, 1);
            geneIndexes.splice(connectionIdx, 1);
          }
        }
        // Remove the neuron
        nodeMap.delete(id);
      }
    }
  }

  // Renumber neurons in nodeMap
  let newIndex = 0;
  const neuronGeneIds: number[] = [];
  for (const [id, neuronNode] of nodeMap) {
    neuronNode.remappedIndex = newIndex;
    neuronGeneIds.push(id);
    newIndex++;
  }

  // Create final array of connections. We want to add first the connections between
  // sensors and neurons, and between neurons and neurons, then the connections with actions
  const finalConnections: Connection[] = [];
  const connectionGeneIndexes: number[] = [];
  for (const toNeurons of [true, false]) {
    for (let connectionIdx = 0; connectionIdx < connections.length; connectionIdx++) {
      const connection = connections[connectionIdx];
      if ((connection.sinkType === NeuronType.NEURON) !== toNeurons) continue;
      const newConnection = connection.copy();
      if (toNeurons) {
        // Use the new index for the sink neuron
        newConnection.sinkId = (<NeuronNode>nodeMap.get(connection.sinkId)).remappedIndex;
      }
      if (newConnection.sourceType === NeuronType.NEURON) {
        // Use the new index for the source neuron
        newConnection.sourceId = (<NeuronNode>nodeMap.get(connection.sourceId)).remappedIndex;
      }
      finalConnections.push(newConnection);
      connectionGeneIndexes.push(geneIndexes[connectionIdx]);
    }
  }

  // Create final array of neurons
  const finalNeurons: Neuron[] = [];
  for (const [_id, neuronNode] of nodeMap) {
    finalNeurons.push(new Neuron(initialNeuronOutput, neuronNode.numInputsFromSensorsOrOtherNeurons !== 0));
  }

  return {
    network: new Network(counts.sensorCount, counts.actionCount, finalNeurons, finalConnections),
    traits,
    connectionGeneIndexes,
    neuronGeneIds,
  };
}
