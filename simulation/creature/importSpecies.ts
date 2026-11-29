import Genome from "./brain/Genome";
import { decodingFromData, GeneDecoding, sameDecoding, translateGenome } from "./brain/geneTranslation";
import { LoadedSpeciesSummary, summarizeGenomeCounts } from "./speciesSummary";
import migrateSavedSimulationData from "../serialization/migrateSavedSimulationData";
import WorldGenerationsData from "../generations/WorldGenerationsData";

export type SpeciesFile = {
  summary: LoadedSpeciesSummary;
  /** how the genes of the file are read: its enabled sensors and actions and its Max neurons */
  decoding: GeneDecoding;
};

/**
 * The species of a saved simulation, read from the text of the file without loading it.
 * A file saved during a generation has species, one saved at its start has genomes,
 * and a setup has neither (the summary has no creatures). Throws if it is not a simulation file.
 */
export function readSpeciesFile(text: string, limit = 50, minPercentage = 0): SpeciesFile {
  const parsed = migrateSavedSimulationData(JSON.parse(text));
  const entries = parsed.startGenomes
    ? parsed.startGenomes.map(({ genes, count }) => ({ genome: new Genome([...genes]), creatures: count }))
    : (parsed.species ?? []).map(({ genes, creatures }) => ({ genome: new Genome([...genes]), creatures: creatures.length }));
  return {
    summary: summarizeGenomeCounts(entries, limit, minPercentage),
    decoding: decodingFromData(parsed.worldGenerationsData),
  };
}

export type ImportedGenome = {
  genes: number[];
  /** genes deleted because their sensor or action is not enabled in the scenario */
  removed: number;
  /** genes whose neuron is not below the Max neurons of the scenario: they connect to another neuron */
  folded: number;
};

/**
 * The genes of a genome of the file rewritten for the scenario, so they keep connecting the same
 * sensors, actions and neurons (genes address them by their position among the enabled ones)
 */
export function importGenome(
  genome: Genome,
  from: GeneDecoding,
  scenario: Pick<WorldGenerationsData, "enabledSensors" | "enabledActions" | "maxNumberNeurons">
): ImportedGenome {
  const { genes, removed, folded } = translateGenome(genome.genes, from, decodingFromData(scenario));
  return { genes, removed, folded };
}

/** true when the genes of the file mean the same in the scenario */
export function sameGeneMeaning(
  from: GeneDecoding,
  scenario: Pick<WorldGenerationsData, "enabledSensors" | "enabledActions" | "maxNumberNeurons">
): boolean {
  return sameDecoding(from, decodingFromData(scenario));
}
