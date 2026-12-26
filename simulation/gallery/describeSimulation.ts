import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
import { withFilterAndRanking } from "@/simulation/serialization/legacySelection";
import type { GalleryLang, Texts } from "./catalog";

/*
The initial conditions of a gallery simulation, read from its setup file, so that the page shows
what the file really holds and not what someone remembered to write, in each language of the
gallery. Plain TypeScript: the page reads the file when it is built, and the tests in Node.
*/

export type InitialConditions = {
  /** cells per side of the square world */
  size: number;
  stepsPerGen: number;
  /** "por generaciones" or "continua", in the language asked for */
  kind: string;
  initialPopulation: number;
  population: string;
  /** undefined in a continuous run, which has no selection method */
  selection?: string;
  /** as a percentage, with the unit */
  mutation: string;
  metabolism: boolean;
  sensors: string[];
  actions: string[];
  /** the map: how many objects of each kind ("2 zonas de reproducción") */
  map: string[];
  /** names of the species of generation 1, when the population starts from lab species */
  species: string[];
};

const POPULATION: Record<string, Texts> = {
  AsexualRandomPopulation: {
    es: "Genes al azar, por todo el mundo", en: "Random genes, all over the world", ca: "Gens a l'atzar, per tot el món",
  },
  AsexualZonePopulation: {
    es: "Genes al azar, en las zonas de nacimiento", en: "Random genes, in the spawn areas", ca: "Gens a l'atzar, a les zones de naixement",
  },
  DefaultSpeciesPopulation: { es: "Especies del laboratorio", en: "Lab species", ca: "Espècies del laboratori" },
};

// by the name of the filter: with no ranking after it, and before the ranking
const FILTER: Record<string, { alone: Texts; before: Texts }> = {
  AliveFilter: {
    alone: { es: "Se reproducen todas las que acaban vivas la generación", en: "All those alive at the end of the generation reproduce", ca: "Es reprodueixen totes les que acaben vives la generació" },
    before: { es: "", en: "", ca: "" },
  },
  ReproductionAreaFilter: {
    alone: { es: "Se reproducen las que acaban la generación dentro de una zona de reproducción", en: "Those that end the generation inside a reproduction area reproduce", ca: "Es reprodueixen les que acaben la generació dins d'una zona de reproducció" },
    before: { es: "De las que acaban la generación dentro de una zona de reproducción, ", en: "Of those that end the generation inside a reproduction area, ", ca: "De les que acaben la generació dins d'una zona de reproducció, " },
  },
  BornFilter: {
    alone: { es: "Sobreviven las que nacen durante la generación con la acción de reproducirse", en: "Those born during the generation through the reproduction action survive", ca: "Sobreviuen les que neixen durant la generació amb l'acció de reproduir-se" },
    before: { es: "De las que nacen durante la generación, ", en: "Of those born during the generation, ", ca: "De les que neixen durant la generació, " },
  },
};

// by the name of the ranking: "the 5 % …"
const RANKING: Record<string, Texts> = {
  RandomRanking: { es: "elegido al azar", en: "drawn at random", ca: "escollit a l'atzar" },
  GreatestDistanceRanking: { es: "que más distancia recorre en línea recta", en: "that travel furthest in a straight line", ca: "que recorre més distància en línia recta" },
  GoalDistanceRanking: { es: "que más se acerca a una zona de reproducción, contando por los pasillos", en: "that get closest to a reproduction area, counted along the corridors,", ca: "que més s'acosta a una zona de reproducció, comptant pels passadissos" },
  GreatestMassRanking: { es: "de animales con más masa", en: "of animals with the most mass", ca: "d'animals amb més massa" },
  PhotosynthesisRanking: { es: "que gana más masa con la fotosíntesis", en: "that gain the most mass from photosynthesis", ca: "que guanya més massa amb la fotosíntesi" },
  PlantMassEatenRanking: { es: "que más masa gana comiendo plantas", en: "that gain the most mass eating plants", ca: "que guanya més massa menjant plantes" },
  AnimalMassEatenRanking: { es: "que más masa gana comiendo animales", en: "that gain the most mass eating animals", ca: "que guanya més massa menjant animals" },
  PreyCaughtRanking: { es: "que caza más presas", en: "that catch the most prey", ca: "que caça més preses" },
  HuntingEfficiencyRanking: { es: "que mata más animales por ataque", en: "that kill the most animals per attack", ca: "que mata més animals per atac" },
  EnergyEfficiencyRanking: { es: "que gana más masa para la que gasta", en: "that gain the most mass for what they spend", ca: "que guanya més massa per a la que gasta" },
  MostChildrenRanking: { es: "que más hijos tiene durante la generación", en: "that have the most children during the generation", ca: "que té més fills durant la generació" },
  GeneTraitRanking: { es: "con el valor más alto o más bajo de un gen de rasgo", en: "with the highest or lowest value of a trait gene", ca: "amb el valor més alt o més baix d'un gen de tret" },
  SimplestBrainRanking: { es: "con el cerebro más simple", en: "with the simplest brains", ca: "amb el cervell més simple" },
};

const TOP: Texts = { es: "se reproduce el {share} {ranking}", en: "the {share} {ranking} reproduce", ca: "es reprodueix el {share} {ranking}" };

function describeSelection(saved: SavedSimulationData, lang: GalleryLang): string {
  // files of older formats have one name for both
  const { worldGenerationsData, constants } = withFilterAndRanking(saved) as SavedSimulationData;
  const { filter, ranking } = worldGenerationsData.selectionMethod;
  if (!FILTER[filter]) return filter;
  if (!RANKING[ranking]) return FILTER[filter].alone[lang];
  const top = TOP[lang].replace("{share}", formatPercent(constants?.SELECTION_TOP_SURVIVORS ?? 0.05, lang)).replace("{ranking}", RANKING[ranking][lang]);
  const text = FILTER[filter].before[lang] + top;
  return text[0].toUpperCase() + text.slice(1);
}

type Names = [string, string];

const OBSTACLE: Texts<Names> = { es: ["obstáculo", "obstáculos"], en: ["obstacle", "obstacles"], ca: ["obstacle", "obstacles"] };
const REPRODUCTION: Texts<Names> = {
  es: ["zona de reproducción", "zonas de reproducción"],
  en: ["reproduction area", "reproduction areas"],
  ca: ["zona de reproducció", "zones de reproducció"],
};
const RAIN: Texts<Names> = { es: ["zona de lluvia", "zonas de lluvia"], en: ["rain area", "rain areas"], ca: ["zona de pluja", "zones de pluja"] };
const RADIATION: Texts<Names> = {
  es: ["zona de radiación", "zonas de radiación"], en: ["radiation area", "radiation areas"], ca: ["zona de radiació", "zones de radiació"],
};
const HEALTH: Texts<Names> = { es: ["zona de salud", "zonas de salud"], en: ["health area", "health areas"], ca: ["zona de salut", "zones de salut"] };

/** each kind of map object, singular and plural */
const OBJECTS: Record<string, Texts<Names>> = {
  RectangleObject: OBSTACLE,
  EllipseObject: OBSTACLE,
  RectangleReproductionArea: REPRODUCTION,
  EllipseReproductionArea: REPRODUCTION,
  RectangleSpawnArea: {
    es: ["zona de nacimiento", "zonas de nacimiento"], en: ["spawn area", "spawn areas"], ca: ["zona de naixement", "zones de naixement"],
  },
  RectangleRainArea: RAIN,
  EllipseRainArea: RAIN,
  RectangleRadiationArea: RADIATION,
  EllipseRadiationArea: RADIATION,
  RectangleHealthArea: HEALTH,
  EllipseHealthArea: HEALTH,
};

const KIND: Texts<{ continuous: string; generational: string }> = {
  es: { continuous: "continua", generational: "por generaciones" },
  en: { continuous: "continuous", generational: "by generations" },
  ca: { continuous: "contínua", generational: "per generacions" },
};

const SPECIES: Texts = { es: "Especie", en: "Species", ca: "Espècie" };

const LOCALES: Texts = { es: "es-ES", en: "en-GB", ca: "ca-ES" };

const formatPercent = (fraction: number, lang: GalleryLang) =>
  `${(fraction * 100).toLocaleString(LOCALES[lang], { maximumFractionDigits: 2 })} %`;

export function describeSimulation(saved: SavedSimulationData, lang: GalleryLang = "es"): InitialConditions {
  const generations = saved.worldGenerationsData;
  const controller = saved.worldControllerData;

  // count the objects by their name, keeping the order in which they first appear
  const counts = new Map<string, { one: string; many: string; count: number }>();
  for (const object of saved.worldObjects ?? []) {
    const [one, many] = OBJECTS[object.type]?.[lang] ?? [object.type, object.type];
    const entry = counts.get(one) ?? { one, many, count: 0 };
    entry.count++;
    counts.set(one, entry);
  }

  const species: { name?: string }[] = saved.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const usesSpecies = generations.populationStrategy === "DefaultSpeciesPopulation";

  return {
    size: controller.size,
    stepsPerGen: controller.stepsPerGen,
    kind: generations.simulationType === "continuous" ? KIND[lang].continuous : KIND[lang].generational,
    initialPopulation: generations.initialPopulation,
    population: POPULATION[generations.populationStrategy]?.[lang] ?? generations.populationStrategy,
    selection: generations.simulationType === "continuous" ? undefined : describeSelection(saved, lang),
    mutation: formatPercent(generations.mutationProbability, lang),
    metabolism: Boolean(generations.metabolismEnabled),
    sensors: [...(generations.enabledSensors ?? [])],
    actions: [...(generations.enabledActions ?? [])],
    map: [...counts.values()].map(({ one, many, count }) => (count === 1 ? `1 ${one}` : `${count} ${many}`)),
    species: usesSpecies ? species.map((s, i) => s.name || `${SPECIES[lang]} ${i + 1}`) : [],
  };
}

/** the initial conditions in each language of the gallery */
export const describeSimulationTexts = (saved: SavedSimulationData): Texts<InitialConditions> => ({
  es: describeSimulation(saved, "es"),
  en: describeSimulation(saved, "en"),
  ca: describeSimulation(saved, "ca"),
});
