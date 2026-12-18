import { ItemGroup } from "@/simulation/creature/brain/sensorActionGroups";
import { Lang, Words } from "./lang";

// the groups of sensors and actions of the Scenario tab (sensorActionGroups.ts), in each language,
// by their id; the English texts are the engine's
const GROUP_TEXT: Record<string, { title: Omit<Words, "en">; description: Omit<Words, "en"> }> = {
  position: {
    title: { es: "Posición", ca: "Posició" },
    description: { es: "Dónde está la criatura en el mundo.", ca: "On és la criatura al món." },
  },
  borders: {
    title: { es: "Distancia a los bordes", ca: "Distància a les vores" },
    description: { es: "A qué distancia están los bordes más cercanos del mundo.", ca: "A quina distància són les vores més properes del món." },
  },
  touch: {
    title: { es: "Tacto (celdas vecinas)", ca: "Tacte (cel·les veïnes)" },
    description: { es: "Si la celda de cada lado está bloqueada.", ca: "Si la cel·la de cada costat està bloquejada." },
  },
  lastMove: {
    title: { es: "Último movimiento", ca: "Últim moviment" },
    description: { es: "La dirección del último movimiento de la criatura.", ca: "La direcció de l'últim moviment de la criatura." },
  },
  internal: {
    title: { es: "Tiempo y estado interno", ca: "Temps i estat intern" },
    description: { es: "Relojes, ruido y la masa de la propia criatura.", ca: "Rellotges, soroll i la massa de la mateixa criatura." },
  },
  surroundings: {
    title: { es: "Entorno", ca: "Entorn" },
    description: { es: "La densidad de población y la radiación alrededor de la criatura.", ca: "La densitat de població i la radiació al voltant de la criatura." },
  },
  prey: {
    title: { es: "Presas", ca: "Preses" },
    description: { es: "La presa más cercana: a qué distancia está y en qué lado.", ca: "La presa més propera: a quina distància és i a quin costat." },
  },
  predators: {
    title: { es: "Depredadores", ca: "Depredadors" },
    description: { es: "El depredador más cercano: a qué distancia está y en qué lado.", ca: "El depredador més proper: a quina distància és i a quin costat." },
  },
  threat: {
    title: { es: "Amenaza", ca: "Amenaça" },
    description: { es: "El depredador o la presa más cercanos en un solo valor. Va con la acción FleeOrChase.", ca: "El depredador o la presa més propers en un sol valor. Va amb l'acció FleeOrChase." },
  },
  oneCellMoves: {
    title: { es: "Movimientos de una celda", ca: "Moviments d'una cel·la" },
    description: { es: "Un impulso de moverse una celda al norte, al sur, al este o al oeste.", ca: "Un impuls de moure's una cel·la al nord, al sud, a l'est o a l'oest." },
  },
  otherMoves: {
    title: { es: "Otros movimientos", ca: "Altres moviments" },
    description: { es: "Un movimiento al azar, o repetir el último.", ca: "Un moviment a l'atzar, o repetir l'últim." },
  },
  guidedMoves: {
    title: { es: "Cazar y huir", ca: "Caçar i fugir" },
    description: { es: "Movimientos guiados por los sensores de presas y Threat.", ca: "Moviments guiats pels sensors de preses i Threat." },
  },
  feeding: {
    title: { es: "Alimentación", ca: "Alimentació" },
    description: { es: "Photosynthesis para las plantas, Attack para los animales.", ca: "Photosynthesis per a les plantes, Attack per als animals." },
  },
  reproduction: {
    title: { es: "Reproducción", ca: "Reproducció" },
    description: { es: "La única forma de nacer en las ejecuciones continuas.", ca: "L'única manera de néixer en les execucions contínues." },
  },
  traits: {
    title: { es: "Genes de rasgo", ca: "Gens de tret" },
    description: {
      es: "No son conexiones: el primer gen que dirige cada uno fija un rasgo de la criatura. No tienen coste.",
      ca: "No són connexions: el primer gen que dirigeix cadascun fixa un tret de la criatura. No tenen cost.",
    },
  },
};

/** the title and the description of a group in a language; a group without a translation keeps its English */
export function groupText<Name extends string>(group: ItemGroup<Name>, lang: Lang): { title: string; description: string } {
  const text = GROUP_TEXT[group.id];
  if (lang === "en" || !text) return { title: group.title, description: group.description };
  return { title: text.title[lang], description: text.description[lang] };
}
