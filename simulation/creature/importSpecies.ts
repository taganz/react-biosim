import Genome from "./brain/Genome";
import { decodingFromData, GeneDecoding, MissingDecoding, missingForGenomes, sameDecoding, translateGenome } from "./brain/geneTranslation";
import { LoadedSpeciesSummary, summarizeGenomeCounts } from "./speciesSummary";
import migrateSavedSimulationData from "../serialization/migrateSavedSimulationData";
import WorldGenerationsData from "../generations/WorldGenerationsData";
import { isSpeciesFile, LabSpecies, loadLab } from "../lab/labSpecies";

export type FileDefaultSpecies = { name: string; genome: Genome; share?: number };

export type SpeciesFile = {
  summary: LoadedSpeciesSummary;
  /** the species of generation 1 of the file (constants.POPULATION_DEFAULT_SPECIES) */
  defaultSpecies: FileDefaultSpecies[];
  /** how the genes of the file are read: its enabled sensors and actions and its Max neurons */
  decoding: GeneDecoding;
};

/**
 * The species of a saved simulation, read from the text of the file without loading it.
 * A file saved during a generation has species, one saved at its start has genomes,
 * and a setup has neither (the summary has no creatures). Any of them can also have species of
 * generation 1 for the Default Species strategy. Throws if it is not a simulation file.
 */
export function readSpeciesFile(text: string, limit = 50, minPercentage = 0): SpeciesFile {
  return readSpeciesData(JSON.parse(text), limit, minPercentage);
}

/** readSpeciesFile() for a file already parsed */
export function readSpeciesData(raw: unknown, limit = 50, minPercentage = 0): SpeciesFile {
  const parsed = migrateSavedSimulationData(raw);
  const entries = parsed.startGenomes
    ? parsed.startGenomes.map(({ genes, count }) => ({ genome: new Genome([...genes]), creatures: count }))
    : (parsed.species ?? []).map(({ genes, creatures }) => ({ genome: new Genome([...genes]), creatures: creatures.length }));
  const saved: unknown = parsed.constants?.POPULATION_DEFAULT_SPECIES;
  const defaultSpecies = (Array.isArray(saved) ? saved : [])
    .filter((entry) => entry && Array.isArray(entry.genome))
    .map((entry, index) => ({
      name: typeof entry.name === "string" && entry.name !== "" ? entry.name : `Species ${index + 1}`,
      genome: new Genome([...entry.genome]),
      ...(typeof entry.share === "number" ? { share: entry.share } : {}),
    }));
  return {
    summary: summarizeGenomeCounts(entries, limit, minPercentage),
    defaultSpecies,
    decoding: decodingFromData(parsed.worldGenerationsData),
  };
}

export type ImportFile = {
  /** the creatures and species of generation 1 of a .sim file; null for a species file */
  sim: SpeciesFile | null;
  /** the lab species of the file: those of a species file, or those saved in a .sim with the lab */
  lab: LabSpecies[];
  /** the version of the app that wrote the file, when it says */
  appVersion?: string;
};

/**
 * What the Lab can import from a file: a species file (exported from the lab) or a .sim file, with
 * the lab species it may include. Throws if it is neither.
 */
const appVersionOf = (raw: unknown): { appVersion?: string } => {
  const { appVersion } = (raw ?? {}) as { appVersion?: unknown };
  return typeof appVersion === "string" && appVersion !== "" ? { appVersion } : {};
};

export function readImportFile(text: string, limit = 50, minPercentage = 0): ImportFile {
  const raw: unknown = JSON.parse(text);
  if (isSpeciesFile(raw)) {
    const lab = loadLab(raw);
    if (lab.length === 0) throw new Error("the species file has no species that can be read.");
    return { sim: null, lab, ...appVersionOf(raw) };
  }
  const lab = raw && typeof raw === "object" ? loadLab((raw as { lab?: unknown }).lab) : [];
  return { sim: readSpeciesData(raw, limit, minPercentage), lab, ...appVersionOf(raw) };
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

type ScenarioDecoding = Pick<WorldGenerationsData, "enabledSensors" | "enabledActions" | "maxNumberNeurons">;

/**
 * The sensors and actions the genomes of the file use that the scenario does not enable, and the
 * Max neurons they need: what importing them would delete or connect to another neuron
 */
export function missingInScenario(genomes: Iterable<Genome>, from: GeneDecoding, scenario: ScenarioDecoding): MissingDecoding {
  return missingForGenomes(Array.from(genomes, (genome) => genome.genes), from, decodingFromData(scenario));
}

/** the scenario with what is missing enabled, and Max neurons raised if needed, so the genomes import unchanged */
export function enableMissing<T extends ScenarioDecoding>(scenario: T, missing: MissingDecoding): T {
  return {
    ...scenario,
    enabledSensors: [...scenario.enabledSensors, ...missing.sensors.filter((name) => !scenario.enabledSensors.includes(name))],
    enabledActions: [...scenario.enabledActions, ...missing.actions.filter((name) => !scenario.enabledActions.includes(name))],
    maxNumberNeurons: Math.max(scenario.maxNumberNeurons, missing.maxNeurons ?? 0),
  };
}

type DraftWithSpecies = {
  constants?: { POPULATION_DEFAULT_SPECIES?: { name: string; genome: number[]; share?: number; generation1?: boolean; fixed?: number }[] } & Record<string, unknown>;
  worldGenerationsData: ScenarioDecoding & { plantGenes?: number[] };
};

/*
Where a rewritten genome comes from: the genes as they were before the first rewrite and the
decoding they had then. Each rewrite starts from them, not from the last rewrite, so steps in
between lose nothing: typing 12 over 3 in Max neurons goes through 1, which would fold every
neuron, and unticking a sensor and ticking it again gives back the genes that read it.
A genome edited in any other way is a new array, so it starts again from its own genes.
*/
const genomeOrigins = new WeakMap<readonly number[], { genes: readonly number[]; decoding: GeneDecoding }>();

function rewriteGenome(genes: number[], from: GeneDecoding, to: GeneDecoding): number[] {
  const origin = genomeOrigins.get(genes) ?? { genes, decoding: from };
  const result = sameDecoding(origin.decoding, to)
    ? origin.genes.slice()
    : translateGenome(origin.genes, origin.decoding, to).genes;
  genomeOrigins.set(result, origin);
  return result;
}

/**
 * The next draft with its genomes rewritten from the decoding of the previous one: when an edit
 * changes the enabled sensors, the enabled actions or Max neurons, the species of generation 1
 * (POPULATION_DEFAULT_SPECIES) and the plant genes keep their brains, as the living creatures do
 * with "Update simulation". A genome rewritten before is rewritten again from its genes before the
 * first rewrite (see genomeOrigins). Returns next unchanged when the decoding is the same.
 */
export function draftKeepingBrains<T extends DraftWithSpecies>(previous: DraftWithSpecies, next: T): T {
  const from = decodingFromData(previous.worldGenerationsData);
  const to = decodingFromData(next.worldGenerationsData);
  if (sameDecoding(from, to)) return next;
  const translate = (genes: number[]) => rewriteGenome(genes, from, to);
  const species = next.constants?.POPULATION_DEFAULT_SPECIES;
  const plantGenes = next.worldGenerationsData.plantGenes;
  return {
    ...next,
    worldGenerationsData: plantGenes?.length
      ? { ...next.worldGenerationsData, plantGenes: translate(plantGenes) }
      : next.worldGenerationsData,
    ...(species?.length
      ? { constants: { ...next.constants, POPULATION_DEFAULT_SPECIES: species.map((entry) => ({ ...entry, genome: translate(entry.genome) })) } }
      : {}),
  };
}

/**
 * The draft with what is missing enabled (see enableMissing). The species of generation 1 already in
 * the draft are rewritten for the new sensors, actions and Max neurons, so they keep their brains
 */
export function draftWithMissingEnabled<T extends DraftWithSpecies>(draft: T, missing: MissingDecoding): T {
  return draftKeepingBrains(draft, { ...draft, worldGenerationsData: enableMissing(draft.worldGenerationsData, missing) });
}
