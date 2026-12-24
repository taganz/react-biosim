import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";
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

const SELECTION: Record<string, Texts> = {
  InsideReproductionAreaSelection: {
    es: "Se reproducen las que acaban la generación dentro de una zona de reproducción",
    en: "Those that end the generation inside a reproduction area reproduce",
    ca: "Es reprodueixen les que acaben la generació dins d'una zona de reproducció",
  },
  GreatestDistanceSelection: {
    es: "Se reproduce el 5 % que más distancia recorre en línea recta",
    en: "The 5 % that travel furthest in a straight line reproduce",
    ca: "Es reprodueix el 5 % que recorre més distància en línia recta",
  },
  GoalDistanceSelection: {
    es: "Se reproduce el 5 % que más se acerca a una zona de reproducción, contando por los pasillos",
    en: "The 5 % that get closest to a reproduction area, counted along the corridors, reproduce",
    ca: "Es reprodueix el 5 % que més s'acosta a una zona de reproducció, comptant pels passadissos",
  },
  GreatestMassSelection: {
    es: "Se reproduce el 5 % de animales con más masa",
    en: "The 5 % of animals with the most mass reproduce",
    ca: "Es reprodueix el 5 % d'animals amb més massa",
  },
  PlantMassEatenSelection: {
    es: "Se reproduce el 5 % que más masa gana comiendo plantas",
    en: "The 5 % that gain the most mass eating plants reproduce",
    ca: "Es reprodueix el 5 % que guanya més massa menjant plantes",
  },
  AnimalMassEatenSelection: {
    es: "Se reproduce el 5 % que más masa gana comiendo animales",
    en: "The 5 % that gain the most mass eating animals reproduce",
    ca: "Es reprodueix el 5 % que guanya més massa menjant animals",
  },
  MostChildrenSelection: {
    es: "Se reproduce el 5 % que más hijos tiene durante la generación",
    en: "The 5 % that have the most children during the generation reproduce",
    ca: "Es reprodueix el 5 % que té més fills durant la generació",
  },
  EnergyEfficiencySelection: {
    es: "Se reproduce el 5 % que gana más masa para la que gasta",
    en: "The 5 % that gain the most mass for what they spend reproduce",
    ca: "Es reprodueix el 5 % que guanya més massa per a la que gasta",
  },
  HuntingEfficiencySelection: {
    es: "Se reproduce el 5 % que mata más animales por ataque",
    en: "The 5 % that kill the most animals per attack reproduce",
    ca: "Es reprodueix el 5 % que mata més animals per atac",
  },
  PhotosynthesisSelection: {
    es: "Se reproduce el 5 % que gana más masa con la fotosíntesis",
    en: "The 5 % that gain the most mass from photosynthesis reproduce",
    ca: "Es reprodueix el 5 % que guanya més massa amb la fotosíntesi",
  },
  SimplestBrainSelection: {
    es: "Se reproducen, de las que acaban en una zona de reproducción, las de cerebro más simple",
    en: "Of those that end inside a reproduction area, the ones with the simplest brains reproduce",
    ca: "Es reprodueixen, de les que acaben en una zona de reproducció, les de cervell més simple",
  },
  ReproductionSelection: {
    es: "Sobreviven las que nacen durante la generación con la acción de reproducirse",
    en: "Those born during the generation through the reproduction action survive",
    ca: "Sobreviuen les que neixen durant la generació amb l'acció de reproduir-se",
  },
};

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
    selection: generations.simulationType === "continuous"
      ? undefined
      : SELECTION[generations.selectionMethod]?.[lang] ?? generations.selectionMethod,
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
