import WorldGenerations from "../WorldGenerations";
import Creature from "../../creature/Creature";

/** Decides which living creatures can be parents. See docs/reference/population-and-selection.md */
export interface SelectionFilter {
  /** saved in files, and the key of the texts of the interface */
  name: string;
  label: string;
  /** whether a living creature passes, at the last step of the generation */
  passes(creature: Creature, generations: WorldGenerations): boolean;
  /** If true, the water is not reset between generations */
  keepsWater?: boolean;
}

/** the areaType of a reproduction area (see WorldObject) */
const REPRODUCTION_AREA = 0;

export const selectionFilters: SelectionFilter[] = [
  // dead creatures never pass any filter, so this one adds nothing to that
  { name: "AliveFilter", label: "Alive at the End", passes: () => true },
  {
    name: "ReproductionAreaFilter", label: "Inside Reproduction Area",
    passes: (creature, generations) => generations.grid.cell(creature.position[0], creature.position[1])
      .objects.some((object) => object.areaType === REPRODUCTION_AREA),
  },
  // the creatures placed at the start of the generation are born at step 1 or before
  { name: "BornFilter", label: "Born During the Generation", keepsWater: true, passes: (creature) => creature.stepBirth > 1 },
];
