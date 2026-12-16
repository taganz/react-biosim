/**
 * The view options of the Simulation tab (what the world canvas draws). A setup file saves
 * them, and loading a file that has them sets them again. They never change what the run does.
 */
export type SavedViewOptions = {
  /** Show objects: the areas of the map */
  showObjects: boolean;
  /** Show water: the water of the empty cells */
  showWater: boolean;
  /** Radiation → Show radiation in cells */
  showRadiation: boolean;
  /** Show mutations: a ring for every birth with a mutated genome */
  showMutations: boolean;
  /** Show bitten plants: an outline around the plants bitten in the last steps */
  showBittenPlants: boolean;
  /** Show bitten plants → the colour of the outline, as #rrggbb */
  bittenPlantsColor: string;
};

type BooleanViewOption = Exclude<keyof SavedViewOptions, "bittenPlantsColor">;

const VIEW_OPTION_KEYS: BooleanViewOption[] = [
  "showObjects", "showWater", "showRadiation", "showMutations", "showBittenPlants",
];

/**
 * the view options of a saved file; those missing or invalid (not true/false, or a colour not
 * written #rrggbb) are left out, and keep their current value
 */
export function loadViewOptions(saved: unknown): Partial<SavedViewOptions> {
  if (!saved || typeof saved !== "object") return {};
  const result: Partial<SavedViewOptions> = {};
  for (const key of VIEW_OPTION_KEYS) {
    const value = (saved as Record<string, unknown>)[key];
    if (typeof value === "boolean") result[key] = value;
  }
  const color = (saved as Record<string, unknown>).bittenPlantsColor;
  if (typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color)) result.bittenPlantsColor = color;
  return result;
}
