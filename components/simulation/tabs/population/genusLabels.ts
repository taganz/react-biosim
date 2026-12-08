import { Genus, TrophicLevel } from "@/simulation/creature/genus";

// common names used in the docs (reference/sensors-and-actions.md#genus)
export const GENUS_LABELS: Record<Genus, string> = {
  plant: "Plant",
  animal_small_still: "Small still animal",
  animal_small_mobile: "Small mobile animal",
  animal_large_still: "Large still animal",
  animal_large_mobile: "Large mobile animal",
  // neither a plant nor an animal: its brain is not connected to Attack or Photosynthesis
  unknown: "Unclassified",
};

export const TROPHIC_LEVEL_LABELS: Record<TrophicLevel, string> = {
  plant: "Plant",
  animal_small: "Small animal",
  animal_large: "Large animal",
  unknown: "Unclassified",
};

// a short code for the species boxes, where there is no room for the name: the trophic
// level (P plant, A small animal, L large animal) and, for animals, s still or m mobile
export const GENUS_INITIALS: Record<Genus, string> = {
  plant: "P",
  animal_small_still: "As",
  animal_small_mobile: "Am",
  animal_large_still: "Ls",
  animal_large_mobile: "Lm",
  unknown: "",
};
