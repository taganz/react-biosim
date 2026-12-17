import { Gene } from "@/simulation/creature/brain/Genome";
import { GeneDecoding } from "@/simulation/creature/brain/geneTranslation";
import { decodeGene } from "@/simulation/creature/brain/buildNetwork";
import { LabSpecies, fromLabSpecies, toLabSpecies } from "./labSpecies";
import { GeneLocks, readLocks, sameLocks } from "@/simulation/creature/brain/geneLocks";

/*
The species of generation 1 of the Lab Species strategy are marked in the lab. The scenario keeps
a copy of them in constants.POPULATION_DEFAULT_SPECIES, because that is what .sim files, config files
and the headless runner read, while the lab lives in the page. Each entry of the copy has the id of
its lab species (labId), and the lab is the source: the name and genes of a linked entry are those of
its lab species, rewritten for the sensors and actions the scenario enables, and so are its locks. Its
share stays in the entry. A lab species is marked when an entry links to it.
*/

/**
 * true when two lists of genes build the same brain with a decoding: genes keep random numbers in the
 * bits of their ids, so the same connection can be written in more than one way
 */
export function sameBrainGenes(a: readonly Gene[], b: readonly Gene[], decoding: GeneDecoding): boolean {
  if (a.length !== b.length) return false;
  const counts = { sensorCount: Math.max(1, decoding.sensors.length), actionCount: Math.max(1, decoding.actions.length), maxNeurons: Math.max(1, decoding.maxNeurons) };
  return a.every((gene, index) => {
    if (gene === b[index]) return true;
    const x = decodeGene(gene, counts);
    const y = decodeGene(b[index], counts);
    return x.sourceType === y.sourceType && x.sourceId === y.sourceId && x.sinkType === y.sinkType
      && x.sinkId === y.sinkId && (gene & 65535) === (b[index] & 65535);
  });
}

export type Generation1Entry = { name: string; genome: Gene[]; share?: number; generation1?: boolean; fixed?: number; zone?: number; mutates?: boolean; locks?: GeneLocks; labId?: string };

/**
 * The entries with each one linked to a lab species, and the lab with the species that were missing:
 * - an entry whose labId is in the lab (and not taken by an earlier entry) keeps it, and gets the name
 *   and genes of that lab species;
 * - otherwise it links to a lab species not linked yet whose genes, as the scenario reads them, are the
 *   same as its genome, with the same locks;
 * - otherwise its genome becomes a new lab species, with its labId if the lab does not use it.
 * Returns the same arrays when nothing changes, so it can run after every change without a loop.
 */
export function linkGeneration1(
  lab: readonly LabSpecies[],
  entries: readonly Generation1Entry[],
  decoding: GeneDecoding,
  newId: () => string,
  source = "the scenario"
): { lab: readonly LabSpecies[]; entries: readonly Generation1Entry[]; added: number } {
  let nextLab: LabSpecies[] | null = null;
  let nextEntries: Generation1Entry[] | null = null;
  const currentLab = () => nextLab ?? lab;
  const linked = new Set<string>();
  // the genes of a lab species as the scenario reads them, computed once
  const readGenes = new Map<string, Gene[]>();
  const genesOf = (species: LabSpecies) => {
    let genes = readGenes.get(species.id);
    if (!genes) {
      genes = fromLabSpecies(species, decoding).genes;
      readGenes.set(species.id, genes);
    }
    return genes;
  };
  let added = 0;

  entries.forEach((entry, index) => {
    let species = entry.labId !== undefined && !linked.has(entry.labId)
      ? currentLab().find((item) => item.id === entry.labId)
      : undefined;
    if (!species) {
      species = currentLab().find((item) => !linked.has(item.id) && sameBrainGenes(genesOf(item), entry.genome, decoding)
        && sameLocks(item.locks, entry.locks));
    }
    if (!species) {
      const usedIds = new Set(currentLab().map((item) => item.id));
      const id = entry.labId !== undefined && !usedIds.has(entry.labId) ? entry.labId : newId();
      species = toLabSpecies(entry.genome, decoding, { id, name: entry.name || `Species ${index + 1}`, source }, readLocks(entry.locks));
      nextLab = [...currentLab(), species];
      added++;
    }
    linked.add(species.id);
    // the genome of the entry stays while it builds the same brain
    const genome = sameBrainGenes(entry.genome, genesOf(species), decoding) ? entry.genome : genesOf(species);
    const locks = readLocks(species.locks);
    if (entry.labId !== species.id || entry.name !== species.name || genome !== entry.genome || !sameLocks(entry.locks, locks)) {
      nextEntries ??= entries.slice();
      const { locks: _locks, ...rest } = entry;
      nextEntries[index] = { ...rest, name: species.name, genome, labId: species.id, ...(locks ? { locks } : {}) };
    }
  });

  return { lab: nextLab ?? lab, entries: nextEntries ?? entries, added };
}

/**
 * The entries of a file just loaded, with the labId of those whose lab species has other genes or locks
 * taken away: the genes of the file are kept, and linkGeneration1() finds or adds the lab species they are.
 */
export function unlinkChanged(
  lab: readonly LabSpecies[],
  entries: readonly Generation1Entry[],
  decoding: GeneDecoding
): Generation1Entry[] {
  return entries.map((entry) => {
    if (entry.labId === undefined) return entry;
    const species = lab.find((item) => item.id === entry.labId);
    if (species && sameBrainGenes(fromLabSpecies(species, decoding).genes, entry.genome, decoding)
      && sameLocks(species.locks, entry.locks)) return entry;
    const { labId: _labId, ...rest } = entry;
    return rest;
  });
}

/** the entry of a lab species, if it is marked */
export const entryOf = (entries: readonly Generation1Entry[], labId: string) =>
  entries.find((entry) => entry.labId === labId);
