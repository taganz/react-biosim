import { Genus, TrophicLevel } from "@/simulation/creature/genus";
import { Words } from "@/components/i18n/lang";

// common names used in the docs (reference/sensors-and-actions.md#genus)
export const GENUS_LABELS: Record<Genus, Words> = {
  plant: { en: "Plant", es: "Planta", ca: "Planta" },
  animal_small_still: { en: "Small still animal", es: "Animal pequeño quieto", ca: "Animal petit quiet" },
  animal_small_mobile: { en: "Small mobile animal", es: "Animal pequeño móvil", ca: "Animal petit mòbil" },
  animal_large_still: { en: "Large still animal", es: "Animal grande quieto", ca: "Animal gran quiet" },
  animal_large_mobile: { en: "Large mobile animal", es: "Animal grande móvil", ca: "Animal gran mòbil" },
  // neither a plant nor an animal: its brain is not connected to Attack or Photosynthesis
  unknown: { en: "Unclassified", es: "Sin clasificar", ca: "Sense classificar" },
};

/** the same names in the plural, in lower case, for counts ("12 small mobile animals") */
export const GENUS_PLURALS: Record<Genus, Words> = {
  plant: { en: "plants", es: "plantas", ca: "plantes" },
  animal_small_still: { en: "small still animals", es: "animales pequeños quietos", ca: "animals petits quiets" },
  animal_small_mobile: { en: "small mobile animals", es: "animales pequeños móviles", ca: "animals petits mòbils" },
  animal_large_still: { en: "large still animals", es: "animales grandes quietos", ca: "animals grans quiets" },
  animal_large_mobile: { en: "large mobile animals", es: "animales grandes móviles", ca: "animals grans mòbils" },
  unknown: { en: "unknown", es: "desconocidos", ca: "desconeguts" },
};

export const TROPHIC_LEVEL_LABELS: Record<TrophicLevel, Words> = {
  plant: { en: "Plant", es: "Planta", ca: "Planta" },
  animal_small: { en: "Small animal", es: "Animal pequeño", ca: "Animal petit" },
  animal_large: { en: "Large animal", es: "Animal grande", ca: "Animal gran" },
  unknown: { en: "Unclassified", es: "Sin clasificar", ca: "Sense classificar" },
};

export const TROPHIC_LEVEL_PLURALS: Record<TrophicLevel, Words> = {
  plant: { en: "Plants", es: "Plantas", ca: "Plantes" },
  animal_small: { en: "Small animals", es: "Animales pequeños", ca: "Animals petits" },
  animal_large: { en: "Large animals", es: "Animales grandes", ca: "Animals grans" },
  unknown: { en: "Unclassified", es: "Sin clasificar", ca: "Sense classificar" },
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
