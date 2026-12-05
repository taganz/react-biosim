import { atom } from "jotai";
import { Gene } from "@/simulation/creature/brain/Genome";
import { GeneDecoding } from "@/simulation/creature/brain/geneTranslation";
import { LabSpecies, loadLab, saveLab, toLabSpecies } from "@/simulation/lab/labSpecies";

// The species of the Lab tab, kept in localStorage. They are read on first use, not on mount, so a
// species sent to the lab before the tab was ever opened is added to the saved ones, not over them.
const STORAGE_KEY = "biosim.lab";

function readStorage(): LabSpecies[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? loadLab(JSON.parse(raw)) : [];
  } catch (error) {
    console.error("Could not read the lab species:", error);
    return [];
  }
}

function writeStorage(species: LabSpecies[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saveLab(species)));
  } catch (error) {
    console.error("Could not save the lab species:", error);
  }
}

// null until read from localStorage
const storedLabAtom = atom<LabSpecies[] | null>(null);

export const labSpeciesAtom = atom(
  (get) => get(storedLabAtom) ?? readStorage(),
  (get, set, update: LabSpecies[] | ((prev: LabSpecies[]) => LabSpecies[])) => {
    const prev = get(storedLabAtom) ?? readStorage();
    const next = typeof update === "function" ? update(prev) : update;
    set(storedLabAtom, next);
    writeStorage(next);
  }
);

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
