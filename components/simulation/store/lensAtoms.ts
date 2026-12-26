import { atom } from "jotai";
import type { GridPosition } from "@/simulation/world/grid/Grid";
import { LENS_CELLS_DEFAULT, lensView, WorldView } from "@/simulation/world/worldLens";
import type WorldController from "@/simulation/world/WorldController";
import type Creature from "@/simulation/creature/Creature";

// the magnifier (WorldLens): a floating panel with a part of the world enlarged
export const lensOpenAtom = atom(false);
// cells on each side of the part it shows
export const lensCellsAtom = atom(LENS_CELLS_DEFAULT);
// keep the selected creature in the middle
export const lensFollowAtom = atom(true);
// the cell in the middle when it follows no creature; null is the middle of the world
export const lensCenterAtom = atom<GridPosition | null>(null);

// the speed to go back to when Slow motion is turned off; null while it is off
export const speedBeforeSlowAtom = atom<{ pauseBetweenSteps: number; immediateSteps: number } | null>(null);

/** The part of the running world the magnifier shows now. A followed creature that dies leaves it where it was */
export function currentLensView(
  worldController: WorldController, followed: Creature | null, center: GridPosition | null, cells: number
): WorldView {
  const size = worldController.simData.worldControllerData.size;
  return lensView(followed?.position ?? center ?? [size / 2, size / 2], cells, size);
}
