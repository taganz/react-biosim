import { GeneLocks, readLocks } from "@/simulation/creature/brain/geneLocks";
import { decodeGene, isTraitAction } from "@/simulation/creature/brain/buildNetwork";
import { Gene } from "@/simulation/creature/brain/Genome";
import { NeuronType } from "@/simulation/creature/brain/Neuron";
import { encodeGene } from "@/simulation/creature/brain/genomeEditing";
import CreatureSensors, { RENAMED_SENSORS, SensorName } from "@/simulation/creature/brain/CreatureSensors";
import CreatureActions, { ActionName } from "@/simulation/creature/brain/CreatureActions";
import { APP_VERSION } from "@/simulation/appVersion";
import {
  GeneDecoding, GenomeTranslation, MissingDecoding, missingForGenomes, translateGenome,
} from "@/simulation/creature/brain/geneTranslation";

/*
The species of the Lab tab. Their genes are kept with every sensor and every action of the
tables enabled (the lab decoding), so the editor can connect any of them whatever the scenario
enables. Each species has its own Max neurons. A species is rewritten with translateGenome() when it
comes into the lab and when it is sent somewhere, as "Update simulation" rewrites living creatures.
*/

export type LabSpecies = {
  /** unique in the lab, not a species id of the world */
  id: string;
  name: string;
  /** the genes with the lab decoding of this species (labDecoding(maxNeurons)) */
  genes: Gene[];
  /** the genes as the species came into the lab, for Revert */
  originalGenes: Gene[];
  maxNeurons: number;
  /** where it came from, to show it */
  source: string;
  /** the sensors and actions mutations never take from its genome (see geneLocks.ts); only names it uses */
  locks?: GeneLocks;
  /** the locks it had when it came into the lab, for Revert */
  originalLocks?: GeneLocks;
};

/** the sensors and actions the genes of a lab species use, by name (trait genes are not connections) */
export function usedParts(genes: readonly Gene[], maxNeurons: number): { sensors: SensorName[]; actions: ActionName[] } {
  const { sensors, actions } = allGeneLists();
  const counts = { sensorCount: sensors.length, actionCount: actions.length, maxNeurons: Math.max(1, maxNeurons) };
  const usedSensors = new Set<number>(), usedActions = new Set<number>();
  for (const gene of genes) {
    const connection = decodeGene(gene, counts);
    if (connection.sinkType === NeuronType.ACTION && isTraitAction(actions[connection.sinkId])) continue;
    if (connection.sourceType === NeuronType.SENSOR) usedSensors.add(connection.sourceId);
    if (connection.sinkType === NeuronType.ACTION) usedActions.add(connection.sinkId);
  }
  return {
    sensors: sensors.filter((_, id) => usedSensors.has(id)),
    actions: actions.filter((_, id) => usedActions.has(id)),
  };
}

/** the locks of a lab species without the names its genes no longer use; undefined when none is left */
export function keptLocks(locks: GeneLocks | null | undefined, genes: readonly Gene[], maxNeurons: number): GeneLocks | undefined {
  const read = readLocks(locks);
  if (!read) return undefined;
  const used = usedParts(genes, maxNeurons);
  const kept = {
    sensors: read.sensors.filter((name) => (used.sensors as string[]).includes(name)),
    actions: read.actions.filter((name) => (used.actions as string[]).includes(name)),
  };
  return kept.sensors.length > 0 || kept.actions.length > 0 ? kept : undefined;
}

/** the species with these genes, keeping only the locks they still use */
export function withGenes(species: LabSpecies, genes: Gene[], locks: GeneLocks | null | undefined = species.locks): LabSpecies {
  const { locks: _locks, ...rest } = species;
  const kept = keptLocks(locks, genes, species.maxNeurons);
  return kept ? { ...rest, genes, locks: kept } : { ...rest, genes };
}

/** the species with a sensor or action locked or unlocked; only a part its genes use can be locked */
export function toggleLock(species: LabSpecies, kind: "sensor" | "action", name: string): LabSpecies {
  const locks = readLocks(species.locks) ?? { sensors: [], actions: [] };
  const key = kind === "sensor" ? "sensors" : "actions";
  const list = locks[key].includes(name) ? locks[key].filter((item) => item !== name) : [...locks[key], name];
  return withGenes(species, species.genes, { ...locks, [key]: list });
}

/** every sensor and every action of the tables, in table order */
export function allGeneLists(): { sensors: SensorName[]; actions: ActionName[] } {
  const sensors = new CreatureSensors();
  sensors.loadFromList(Object.keys(sensors.data) as SensorName[]);
  const actions = new CreatureActions(0);
  actions.loadFromList(Object.keys(actions.data));
  return { sensors: sensors.enabledSensors, actions: actions.enabledActions };
}

/** how the genes of a lab species are read */
export function labDecoding(maxNeurons: number): GeneDecoding {
  return { ...allGeneLists(), maxNeurons };
}

/** the lists of the lab decoding, in the shape editorContext() and the drafts use */
export function labLists(maxNeurons: number) {
  const { sensors, actions } = allGeneLists();
  return { enabledSensors: sensors, enabledActions: actions, maxNumberNeurons: maxNeurons };
}

/** a lab species from genes read with another decoding: its brain stays the same */
export function toLabSpecies(
  genes: readonly Gene[], from: GeneDecoding, fields: { id: string; name: string; source: string }, locks?: GeneLocks | null
): LabSpecies {
  const maxNeurons = Math.max(1, from.maxNeurons);
  const labGenes = translateGenome(genes, from, labDecoding(maxNeurons)).genes;
  const kept = keptLocks(locks, labGenes, maxNeurons);
  return { ...fields, genes: labGenes, originalGenes: labGenes.slice(), maxNeurons, ...(kept ? { locks: kept, originalLocks: kept } : {}) };
}

/** the genes of a lab species for another decoding, with what is lost on the way */
export function fromLabSpecies(species: Pick<LabSpecies, "genes" | "maxNeurons">, to: GeneDecoding): GenomeTranslation {
  return translateGenome(species.genes, labDecoding(species.maxNeurons), to);
}

/** the sensors, actions and Max neurons a decoding lacks to keep every gene of these species */
export function missingForLab(species: readonly Pick<LabSpecies, "genes" | "maxNeurons">[], to: GeneDecoding): MissingDecoding {
  const result: MissingDecoding = { sensors: [], actions: [], maxNeurons: null };
  for (const entry of species) {
    const missing = missingForGenomes([entry.genes], labDecoding(entry.maxNeurons), to);
    result.sensors.push(...missing.sensors.filter((name) => !result.sensors.includes(name)));
    result.actions.push(...missing.actions.filter((name) => !result.actions.includes(name)));
    if (missing.maxNeurons !== null) result.maxNeurons = Math.max(result.maxNeurons ?? 0, missing.maxNeurons);
  }
  // in table order, as the enabled lists are
  const all = allGeneLists();
  result.sensors = all.sensors.filter((name) => result.sensors.includes(name));
  result.actions = all.actions.filter((name) => result.actions.includes(name));
  return result;
}

export const lacksSomething = (missing: MissingDecoding) =>
  missing.sensors.length > 0 || missing.actions.length > 0 || missing.maxNeurons !== null;

/** the species with another Max neurons: neurons not below it connect to another neuron */
export function withMaxNeurons(species: LabSpecies, maxNeurons: number): LabSpecies {
  if (!Number.isInteger(maxNeurons) || maxNeurons < 1 || maxNeurons === species.maxNeurons) return species;
  const from = labDecoding(species.maxNeurons);
  const to = labDecoding(maxNeurons);
  return {
    ...species,
    genes: translateGenome(species.genes, from, to).genes,
    originalGenes: translateGenome(species.originalGenes, from, to).genes,
    maxNeurons,
  };
}

/** the stamina of a basic plant */
export const BASIC_PLANT_STAMINA = 0.2;

/**
 * A basic plant for the lab, with 1 neuron: N0 → Photosynthesis and N0 → Reproduction (weight 1; a
 * neuron with no inputs keeps its output of 0.5, so both actions always run) and a Stamina gene of 0.2
 * (stamina = (weight + 4) / 8).
 */
export function basicPlant(fields: { id: string; name: string; source: string }): LabSpecies {
  const { actions } = allGeneLists();
  const action = (name: ActionName) => actions.indexOf(name);
  const fromNeuron = (sinkId: number, weight: number) =>
    encodeGene({ sourceType: NeuronType.NEURON, sourceId: 0, sinkType: NeuronType.ACTION, sinkId, weight });
  const stamina = encodeGene({
    sourceType: NeuronType.SENSOR, sourceId: 0, sinkType: NeuronType.ACTION, sinkId: action("Stamina"),
    weight: BASIC_PLANT_STAMINA * 8 - 4,
  });
  const genes = [fromNeuron(action("Photosynthesis"), 1), fromNeuron(action("Reproduction"), 1), stamina];
  return { ...fields, genes, originalGenes: genes.slice(), maxNeurons: 1 };
}

/*
Saved form (.sim files when they include the lab): the species with the sensor and
action lists their genes were written with. Read again with other tables (a sensor added since),
the genes are rewritten for the current ones.
*/
export type SavedLab = {
  sensors: string[];
  actions: string[];
  species: LabSpecies[];
};

export function saveLab(species: readonly LabSpecies[]): SavedLab {
  const { sensors, actions } = allGeneLists();
  return { sensors, actions, species: species.map((entry) => ({ ...entry, genes: entry.genes.slice(), originalGenes: entry.originalGenes.slice() })) };
}

/**
 * The lab with the species of a loaded file added at the end. A species already in the lab (same id
 * and genes) is not added again; one with the id of another gets a new id from newId.
 */
export function mergeLab(current: readonly LabSpecies[], incoming: readonly LabSpecies[], newId: () => string): { species: LabSpecies[]; added: number } {
  const species = current.slice();
  let added = 0;
  for (const entry of incoming) {
    const same = species.find((item) => item.id === entry.id);
    if (same && same.maxNeurons === entry.maxNeurons && same.genes.length === entry.genes.length
      && same.genes.every((gene, index) => gene === entry.genes[index])) continue;
    species.push(same ? { ...entry, id: newId() } : entry);
    added++;
  }
  return { species, added };
}

const isGeneList = (value: unknown): value is Gene[] =>
  Array.isArray(value) && value.every((gene) => typeof gene === "number" && Number.isFinite(gene));

/** the species of a saved lab; entries that cannot be read are left out */
export function loadLab(saved: unknown): LabSpecies[] {
  if (!saved || typeof saved !== "object") return [];
  const { sensors, actions, species } = saved as Partial<SavedLab>;
  if (!Array.isArray(species) || !Array.isArray(sensors) || !Array.isArray(actions)) return [];
  const current = allGeneLists();
  // a name the tables no longer have cannot be enabled: its genes are deleted. A renamed sensor
  // keeps its genes under its new name
  const savedSensors = sensors.filter((name): name is string => typeof name === "string")
    .map((name) => (RENAMED_SENSORS[name] ?? name) as SensorName);
  const savedActions = actions.filter((name): name is ActionName => typeof name === "string");
  const result: LabSpecies[] = [];
  const ids = new Set<string>();
  species.forEach((entry, index) => {
    if (!entry || typeof entry !== "object" || !isGeneList(entry.genes) || entry.genes.length === 0) return;
    const maxNeurons = Number.isInteger(entry.maxNeurons) && entry.maxNeurons >= 1 ? entry.maxNeurons : 1;
    const from: GeneDecoding = { sensors: savedSensors, actions: savedActions, maxNeurons };
    const to: GeneDecoding = { ...current, maxNeurons };
    const original = isGeneList(entry.originalGenes) && entry.originalGenes.length > 0 ? entry.originalGenes : entry.genes;
    let id = typeof entry.id === "string" && entry.id !== "" ? entry.id : `saved-${index}`;
    while (ids.has(id)) id += "+";
    ids.add(id);
    const genes = translateGenome(entry.genes, from, to).genes;
    const originalGenes = translateGenome(original, from, to).genes;
    const locks = keptLocks(entry.locks, genes, maxNeurons);
    const originalLocks = keptLocks(entry.originalLocks, originalGenes, maxNeurons);
    result.push({
      id,
      name: typeof entry.name === "string" ? entry.name : `Species ${index + 1}`,
      genes,
      originalGenes,
      maxNeurons,
      source: typeof entry.source === "string" ? entry.source : "",
      ...(locks ? { locks } : {}),
      ...(originalLocks ? { originalLocks } : {}),
    });
  });
  return result;
}

/*
Species file (.species.json): lab species alone, to take them to another scenario or share them
without a whole .sim. It is a saved lab with a format mark, read again with loadLab().
*/
export const SPECIES_FILE_FORMAT = "biosim-lab-species";

/** version: of the file format; appVersion: of the app that wrote it (package.json), to tell where a file comes from */
export type SpeciesFileData = SavedLab & { format: typeof SPECIES_FILE_FORMAT; version: 1; appVersion: string };

export function saveSpeciesFile(species: readonly LabSpecies[]): SpeciesFileData {
  return { format: SPECIES_FILE_FORMAT, version: 1, appVersion: APP_VERSION, ...saveLab(species) };
}

export const isSpeciesFile = (data: unknown): boolean =>
  !!data && typeof data === "object" && (data as { format?: unknown }).format === SPECIES_FILE_FORMAT;

/** a file name for exported species: the name of the only one, or how many there are */
export function speciesFileName(species: readonly Pick<LabSpecies, "name">[]): string {
  const base = species.length === 1 ? species[0].name : `${species.length} lab species`;
  // characters file systems do not accept
  const safe = base.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim() || "lab species";
  return `${safe}.species.json`;
}
