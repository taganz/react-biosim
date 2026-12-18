import type { SavedSimulationData } from "@/simulation/serialization/data/SavedSimulationData";

/*
The initial conditions of a gallery simulation, read from its setup file, so that the page shows
what the file really holds and not what someone remembered to write. Its words are in Spanish, as
the gallery is. Plain TypeScript: the page reads the file when it is built, and the tests in Node.
*/

export type InitialConditions = {
  /** cells per side of the square world */
  size: number;
  stepsPerGen: number;
  /** "generacional" or "continua" */
  kind: string;
  initialPopulation: number;
  population: string;
  selection: string;
  /** as a percentage, with the unit */
  mutation: string;
  metabolism: boolean;
  sensors: string[];
  actions: string[];
  /** the map: how many objects of each kind, in Spanish ("2 zonas de reproducción") */
  map: string[];
  /** names of the species of generation 1, when the population starts from lab species */
  species: string[];
};

const POPULATION: Record<string, string> = {
  AsexualRandomPopulation: "Genes al azar, por todo el mundo",
  AsexualZonePopulation: "Genes al azar, en las zonas de nacimiento",
  DefaultSpeciesPopulation: "Especies del laboratorio",
};

const SELECTION: Record<string, string> = {
  InsideReproductionAreaSelection: "Se reproducen las que acaban la generación dentro de una zona de reproducción",
  GreatestDistanceSelection: "Se reproduce el 5 % que más distancia recorre en línea recta",
  GoalDistanceSelection: "Se reproduce el 5 % que más se acerca a una zona de reproducción, contando por los pasillos",
  GreatestMassSelection: "Se reproduce el 5 % de animales con más masa",
  PlantMassEatenSelection: "Se reproduce el 5 % que más masa gana comiendo plantas",
  AnimalMassEatenSelection: "Se reproduce el 5 % que más masa gana comiendo animales",
  ReproductionSelection: "Sobreviven las que nacen durante la generación con la acción de reproducirse",
};

/** each kind of map object, singular and plural */
const OBJECTS: Record<string, [string, string]> = {
  RectangleObject: ["obstáculo", "obstáculos"],
  EllipseObject: ["obstáculo", "obstáculos"],
  RectangleReproductionArea: ["zona de reproducción", "zonas de reproducción"],
  EllipseReproductionArea: ["zona de reproducción", "zonas de reproducción"],
  RectangleSpawnArea: ["zona de nacimiento", "zonas de nacimiento"],
  RectangleRainArea: ["zona de lluvia", "zonas de lluvia"],
  EllipseRainArea: ["zona de lluvia", "zonas de lluvia"],
  RectangleRadiationArea: ["zona de radiación", "zonas de radiación"],
  EllipseRadiationArea: ["zona de radiación", "zonas de radiación"],
  RectangleHealthArea: ["zona de salud", "zonas de salud"],
  EllipseHealthArea: ["zona de salud", "zonas de salud"],
};

const formatPercent = (fraction: number) =>
  `${(fraction * 100).toLocaleString("es-ES", { maximumFractionDigits: 2 })} %`;

export function describeSimulation(saved: SavedSimulationData): InitialConditions {
  const generations = saved.worldGenerationsData;
  const controller = saved.worldControllerData;

  // count the objects by their Spanish name, keeping the order in which they first appear
  const counts = new Map<string, { one: string; many: string; count: number }>();
  for (const object of saved.worldObjects ?? []) {
    const [one, many] = OBJECTS[object.type] ?? [object.type, object.type];
    const entry = counts.get(one) ?? { one, many, count: 0 };
    entry.count++;
    counts.set(one, entry);
  }

  const species: { name?: string }[] = saved.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const usesSpecies = generations.populationStrategy === "DefaultSpeciesPopulation";

  return {
    size: controller.size,
    stepsPerGen: controller.stepsPerGen,
    kind: generations.simulationType === "continuous" ? "continua" : "por generaciones",
    initialPopulation: generations.initialPopulation,
    population: POPULATION[generations.populationStrategy] ?? generations.populationStrategy,
    selection: SELECTION[generations.selectionMethod] ?? generations.selectionMethod,
    mutation: formatPercent(generations.mutationProbability),
    metabolism: Boolean(generations.metabolismEnabled),
    sensors: [...(generations.enabledSensors ?? [])],
    actions: [...(generations.enabledActions ?? [])],
    map: [...counts.values()].map(({ one, many, count }) => (count === 1 ? `1 ${one}` : `${count} ${many}`)),
    species: usesSpecies ? species.map((s, i) => s.name || `Especie ${i + 1}`) : [],
  };
}
