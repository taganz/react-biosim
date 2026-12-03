import { Genus, TrophicLevel } from "@/simulation/creature/genus";

// common names used in the docs (reference/sensors-and-actions.md#genus)
export const GENUS_LABELS: Record<Genus, string> = {
  plant: "Plant",
  animal_small_still: "Small still animal",
  animal_small_mobile: "Small mobile animal",
  animal_large_still: "Large still animal",
  animal_large_mobile: "Large mobile animal",
  unknown: "Unknown",
};

export const TROPHIC_LEVEL_LABELS: Record<TrophicLevel, string> = {
  plant: "Plant",
  animal_small: "Small animal",
  animal_large: "Large animal",
  unknown: "Unknown",
};

// one letter for the species boxes, where there is no room for the name: the trophic level
export const GENUS_INITIALS: Record<Genus, string> = {
  plant: "P",
  animal_small_still: "A",
  animal_small_mobile: "A",
  animal_large_still: "L",
  animal_large_mobile: "L",
  unknown: "",
};
