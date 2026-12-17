import { GeneLocks, sameLocks } from "@/simulation/creature/brain/geneLocks";
import { atom } from "jotai";
import { Gene } from "@/simulation/creature/brain/Genome";
import { decodingFromData, GeneDecoding } from "@/simulation/creature/brain/geneTranslation";
import { LabSpecies, toLabSpecies } from "@/simulation/lab/labSpecies";
import { Generation1Entry, linkGeneration1 } from "@/simulation/lab/labGeneration1";
import { radiationToolAtom } from "./guiControlsAtoms";
import { simulationDataAtom, worldControllerAtom } from "./worldAtoms";

// The species of the Lab tab. They live in memory only and are lost when the page is reloaded: to
// keep them, save a .sim file with "Include the lab species".
export const labSpeciesAtom = atom<LabSpecies[]>([]);

/** the earlier genes of each lab species, to undo; kept while the tab is closed, not saved */
export const labUndoAtom = atom<Record<string, Gene[][]>>({});

/** the lab species shown in the editor */
export const labSelectedIdAtom = atom<string | null>(null);

let nextLabId = 0;
export const newLabId = () => `lab-${Date.now().toString(36)}-${nextLabId++}`;

/** adds a genome read with a decoding to the lab, selected; returns its lab id */
export const sendToLabAtom = atom(null, (_get, set, { genes, decoding, name, source }: {
  genes: readonly Gene[]; decoding: GeneDecoding; name: string; source: string;
}) => {
  const species = toLabSpecies(genes, decoding, { id: newLabId(), name, source });
  set(labSpeciesAtom, (prev) => [...prev, species]);
  set(labSelectedIdAtom, species.id);
  return species.id;
});

/**
 * adds a species read from a species file (or the lab of a .sim) to the lab, selected, with a new id
 * so it is not linked to a species of generation 1 by an id it had elsewhere; returns its lab id
 */
export const addLabSpeciesAtom = atom(null, (_get, set, { species, source }: { species: LabSpecies; source: string }) => {
  const entry: LabSpecies = {
    ...species, id: newLabId(), genes: species.genes.slice(), originalGenes: species.originalGenes.slice(), source,
  };
  set(labSpeciesAtom, (prev) => [...prev, entry]);
  set(labSelectedIdAtom, entry.id);
  return entry.id;
});

/**
 * Place mode: while set, a click on the world puts a creature with these genes on the cell
 * (WorldController.placeCreature) instead of selecting. Set from the Lab and Population tabs,
 * cleared with Esc or Stop. The genes are read with decoding and rewritten for the running
 * simulation at each click.
 */
/** labId: the lab species it places, whose edits it follows; locks: the sensors and actions its lineage keeps */
export type PlaceMode = { label: string; genes: Gene[]; decoding: GeneDecoding; labId?: string; locks?: GeneLocks | null };
export const placeModeAtom = atom<PlaceMode | null>(null);
/** what the last click of place mode did, shown under the world */
export const placeMessageAtom = atom<{ text: string; error: boolean } | null>(null);

/** starts place mode; the radiation tool, which also takes clicks on the world, is turned off */
export const startPlaceModeAtom = atom(null, (_get, set, mode: PlaceMode) => {
  set(radiationToolAtom, false);
  set(placeMessageAtom, null);
  set(placeModeAtom, mode);
});

/**
 * Links the species of generation 1 of the draft (POPULATION_DEFAULT_SPECIES) with the lab, where they
 * are marked (see linkGeneration1): adds to the lab the ones it lacks and gives the others the name
 * and genes of their lab species. Run after every change of either; it changes nothing when they agree.
 */
export const syncGeneration1Atom = atom(null, (get, set) => {
  const lab = get(labSpeciesAtom);
  const draft = get(simulationDataAtom);
  const entries: Generation1Entry[] = draft.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const result = linkGeneration1(lab, entries, decodingFromData(draft.worldGenerationsData), newLabId);
  if (result.lab !== lab) set(labSpeciesAtom, result.lab.slice());
  if (result.entries !== entries) {
    const species = result.entries.slice();
    // a draft that matched the running simulation still matches it when only names and links changed
    const controller = get(worldControllerAtom);
    const onlyLinks = species.every((entry, index) => entry.genome === entries[index].genome && sameLocks(entry.locks, entries[index].locks));
    if (controller && controller.simData === draft && onlyLinks) set(simulationDataAtom, controller.setDefaultSpeciesLinks(species));
    else set(simulationDataAtom, { ...draft, constants: { ...draft.constants, POPULATION_DEFAULT_SPECIES: species } });
  }
});
