import WorldObject from "@/simulation/world/objects/WorldObject";
import { atom, SetStateAction } from "jotai";
import { simulationDataAtom } from "./worldAtoms";
import { withZoneNumbers } from "@/simulation/generations/population/spawnZones";

export const mapDesignerFullscreenAtom = atom(false);
// the map designer edits the map of the Scenario draft, at the draft's world size
export const mapDesignerWorldSizeAtom = atom((get) => get(simulationDataAtom).worldControllerData.size);
// the objects of the draft with a zone number on every spawn area (spawn areas of older files have
// none): the editor shows and keeps them, so editing does not renumber zones. Cached by array, so a
// read returns the same objects until the draft changes
const numberedObjects = new WeakMap<WorldObject[], WorldObject[]>();
const withNumbers = (objects: WorldObject[]) => {
  let numbered = numberedObjects.get(objects);
  if (!numbered) {
    numbered = withZoneNumbers(objects);
    numberedObjects.set(objects, numbered);
  }
  return numbered;
};

export const mapDesignerObjectsAtom = atom(
  (get) => withNumbers(get(simulationDataAtom).worldObjects),
  (get, set, update: SetStateAction<WorldObject[]>) => {
    const simulationData = get(simulationDataAtom);
    const worldObjects = typeof update === "function" ? update(withNumbers(simulationData.worldObjects)) : update;
    set(simulationDataAtom, { ...simulationData, worldObjects });
  }
);
export const mapDesignerSelectedObjectIndexAtom = atom<number | undefined>(
  undefined
);
