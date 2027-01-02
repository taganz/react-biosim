import { PopulationSample } from "@/simulation/world/stats/GenerationRegistry";
import { GENERA, Genus } from "@/simulation/creature/genus";
import { GraphSeries } from "@/components/global/graphs/LinearGraph";
import { Words } from "@/components/i18n/lang";

// The groups of creatures that the Population and Phase space charts count

const PLANT_COLOR = "green";
const ANIMAL_COLOR = "red";

/** a line of the chart, with its name for the counts above it */
export type NamedSeries = GraphSeries & { key: string; label: Words; count: (sample: PopulationSample) => number };

const genusCount = (sample: PopulationSample, genus: Genus) => sample.genera?.[GENERA.indexOf(genus)] ?? 0;
export const sumOf = (...genera: Genus[]) => (sample: PopulationSample) =>
  genera.reduce((sum, genus) => sum + genusCount(sample, genus), 0);

export const countUnknown = sumOf("unknown");

export function namedSeries(key: string, label: Words, color: string, count: (sample: PopulationSample) => number): NamedSeries {
  return { key, label, color, count, getter: (sample: PopulationSample) => [sample.step, count(sample)] };
}

const PLANTS: Words = { en: "plants", es: "plantas", ca: "plantes" };
export const UNKNOWN: Words = { en: "unknown", es: "desconocidos", ca: "desconeguts" };

// the colours of the Genus phenotype mode (GENUS_SHADES), and grey for unknown
export const GENUS_COLORS: Record<Genus, string> = {
  plant: "hsl(122, 70%, 35%)",
  animal_small_still: "hsl(32, 90%, 50%)",
  animal_small_mobile: "hsl(220, 80%, 50%)",
  animal_large_still: "hsl(285, 65%, 50%)",
  animal_large_mobile: "hsl(358, 80%, 48%)",
  unknown: "hsl(0, 0%, 55%)",
};

/** plants, and every creature that is not a plant: what files saved before the genera were counted have */
export const PLANTS_ANIMALS_SERIES: NamedSeries[] = [
  namedSeries("plants", PLANTS, PLANT_COLOR, (sample) => sample.plants),
  namedSeries("animals", { en: "animals", es: "animales", ca: "animals" }, ANIMAL_COLOR, (sample) => sample.animals),
];

export const TROPHIC_SERIES: NamedSeries[] = [
  namedSeries("plants", PLANTS, GENUS_COLORS.plant, sumOf("plant")),
  namedSeries("small animals", { en: "small animals", es: "animales pequeños", ca: "animals petits" },
    GENUS_COLORS.animal_small_mobile, sumOf("animal_small_still", "animal_small_mobile")),
  namedSeries("large animals", { en: "large animals", es: "animales grandes", ca: "animals grans" },
    GENUS_COLORS.animal_large_mobile, sumOf("animal_large_still", "animal_large_mobile")),
  namedSeries("unknown", UNKNOWN, GENUS_COLORS.unknown, sumOf("unknown")),
];
