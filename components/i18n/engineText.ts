import { Words } from "./lang";

/*
The texts of the engine that the interface shows, by their key: the class name of a selection
method or a population strategy, the value of a rain type… The engine keeps them in English
(the headless runner and the logs use them); the interface shows them from here.
*/

export type Fitness = { label: Words; unit?: Words };

type SelectionText = {
  label: Words;
  description: Words;
  /** what the run rewards, for the legend of the world. Of a filter: when nothing ranks after it */
  goal: Words;
};

/** the filters of the selection method, by name (selectionFilters). before: what goes before the goal of a ranking */
export const FILTER_TEXT: Record<string, SelectionText & { before: Words }> = {
  AliveFilter: {
    label: { en: "Alive at the End", es: "Vivas al final", ca: "Vives al final" },
    description: {
      en: "Every creature alive at the last step can survive, wherever it is.",
      es: "Puede sobrevivir toda criatura viva en el último paso, esté donde esté.",
      ca: "Pot sobreviure tota criatura viva en l'últim pas, sigui on sigui.",
    },
    goal: {
      en: "creatures still alive when the generation ends survive.",
      es: "sobreviven las criaturas que siguen vivas cuando acaba la generación.",
      ca: "sobreviuen les criatures que continuen vives quan s'acaba la generació.",
    },
    before: {
      en: "",
      es: "",
      ca: "",
    },
  },
  ReproductionAreaFilter: {
    label: { en: "Inside Reproduction Area", es: "Dentro de un área de reproducción", ca: "Dins d'una àrea de reproducció" },
    description: {
      en: "Only creatures alive inside a reproduction area at the last step can survive.",
      es: "Solo pueden sobrevivir las criaturas vivas dentro de un área de reproducción en el último paso.",
      ca: "Només poden sobreviure les criatures vives dins d'una àrea de reproducció en l'últim pas.",
    },
    goal: {
      en: "creatures that are inside a reproduction area when the generation ends survive.",
      es: "sobreviven las criaturas que están dentro de un área de reproducción cuando acaba la generación.",
      ca: "sobreviuen les criatures que són dins d'una àrea de reproducció quan s'acaba la generació.",
    },
    before: {
      en: "of the creatures inside a reproduction area when the generation ends, ",
      es: "de las criaturas que están dentro de un área de reproducción cuando acaba la generación, ",
      ca: "de les criatures que són dins d'una àrea de reproducció quan s'acaba la generació, ",
    },
  },
  BornFilter: {
    label: { en: "Born During the Generation", es: "Nacidas durante la generación", ca: "Nascudes durant la generació" },
    description: {
      en: "Only creatures born during the generation with the Reproduction action can survive. The water is not reset between generations. Needs metabolism.",
      es: "Solo pueden sobrevivir las criaturas nacidas durante la generación con la acción Reproduction. El agua no se reinicia entre generaciones. Necesita metabolismo.",
      ca: "Només poden sobreviure les criatures nascudes durant la generació amb l'acció Reproduction. L'aigua no es reinicia entre generacions. Necessita metabolisme.",
    },
    goal: {
      en: "creatures born during the generation survive.",
      es: "sobreviven las criaturas nacidas durante la generación.",
      ca: "sobreviuen les criatures nascudes durant la generació.",
    },
    before: {
      en: "of the creatures born during the generation, ",
      es: "de las criaturas nacidas durante la generación, ",
      ca: "de les criatures nascudes durant la generació, ",
    },
  },
};

/** the rankings of the selection method, by name (selectionRankings). fitness: what the fitness
 *  chart and the control bar show; without one, the survival rate */
export const RANKING_TEXT: Record<string, Omit<SelectionText, "goal"> & { goal?: Words; fitness?: Fitness }> = {
  NoRanking: {
    label: { en: "No ranking", es: "Sin ranking", ca: "Sense rànquing" },
    description: {
      en: "Every creature that passes the filter survives.",
      es: "Sobreviven todas las criaturas que pasan el filtro.",
      ca: "Sobreviuen totes les criatures que passen el filtre.",
    },
  },
  RandomRanking: {
    label: { en: "Random", es: "Al azar", ca: "A l'atzar" },
    description: {
      en: "The survivors are drawn at random, whatever their genes: the genes change only by chance (genetic drift).",
      es: "Los supervivientes se eligen al azar, tengan los genes que tengan: los genes solo cambian por azar (deriva genética).",
      ca: "Els supervivents s'escullen a l'atzar, tinguin els gens que tinguin: els gens només canvien per atzar (deriva genètica).",
    },
    goal: {
      en: "some drawn at random survive: nothing is selected.",
      es: "sobreviven algunas elegidas al azar: no se selecciona nada.",
      ca: "en sobreviuen algunes escollides a l'atzar: no se selecciona res.",
    },
  },
  GreatestDistanceRanking: {
    label: { en: "Greatest Distance (in dev)", es: "Mayor distancia (en desarrollo)", ca: "Distància més gran (en desenvolupament)" },
    description: {
      en: "Ranks by the distance index, which rewards long straight runs.",
      es: "Ordena por el índice de distancia, que premia los recorridos largos y rectos.",
      ca: "Ordena per l'índex de distància, que premia els recorreguts llargs i rectes.",
    },
    goal: {
      en: "those that travel farthest survive.",
      es: "sobreviven las que llegan más lejos.",
      ca: "sobreviuen les que arriben més lluny.",
    },
    fitness: { label: { en: "Distance index", es: "Índice de distancia", ca: "Índex de distància" } },
  },
  GoalDistanceRanking: {
    label: { en: "Goal Distance", es: "Distancia a la meta", ca: "Distància a la meta" },
    description: {
      en: "Ranks by how much closer they got to a reproduction area, counting the steps along free cells around the obstacles (a maze).",
      es: "Ordena por cuánto se han acercado a un área de reproducción, contando los pasos por celdas libres alrededor de los obstáculos (un laberinto).",
      ca: "Ordena per com s'han acostat a una àrea de reproducció, comptant els passos per cel·les lliures al voltant dels obstacles (un laberint).",
    },
    goal: {
      en: "those that get closest to a reproduction area survive.",
      es: "sobreviven las que más se acercan a un área de reproducción.",
      ca: "sobreviuen les que més s'acosten a una àrea de reproducció.",
    },
    fitness: { label: { en: "Progress to goal", es: "Avance hacia la meta", ca: "Avanç cap a la meta" }, unit: { en: "steps", es: "pasos", ca: "passos" } },
  },
  GreatestMassRanking: {
    label: { en: "Greatest Mass (animals only)", es: "Mayor masa (solo animales)", ca: "Massa més gran (només animals)" },
    description: {
      en: "Ranks the animals by mass. Only animals can survive.",
      es: "Ordena los animales por masa. Solo pueden sobrevivir animales.",
      ca: "Ordena els animals per massa. Només poden sobreviure animals.",
    },
    goal: {
      en: "the heaviest animals survive.",
      es: "sobreviven los animales más pesados.",
      ca: "sobreviuen els animals més pesants.",
    },
    fitness: { label: { en: "Greatest mass", es: "Mayor masa", ca: "Massa més gran" } },
  },
  PhotosynthesisRanking: {
    label: { en: "Photosynthesis", es: "Fotosíntesis", ca: "Fotosíntesi" },
    description: {
      en: "Ranks by the mass gained from photosynthesis. Those at 0 never survive. Needs metabolism.",
      es: "Ordena por la masa ganada con la fotosíntesis. Las que están a 0 nunca sobreviven. Necesita metabolismo.",
      ca: "Ordena per la massa guanyada amb la fotosíntesi. Les que són a 0 mai no sobreviuen. Necessita metabolisme.",
    },
    goal: {
      en: "those that gain the most mass from photosynthesis survive.",
      es: "sobreviven las que ganan más masa con la fotosíntesis.",
      ca: "sobreviuen les que guanyen més massa amb la fotosíntesi.",
    },
    fitness: { label: { en: "Mass from photosynthesis", es: "Masa de la fotosíntesis", ca: "Massa de la fotosíntesi" } },
  },
  PlantMassEatenRanking: {
    label: { en: "Plant Mass Eaten", es: "Masa vegetal comida", ca: "Massa vegetal menjada" },
    description: {
      en: "Ranks by the mass gained eating plants. Those at 0 never survive. Needs metabolism.",
      es: "Ordena por la masa ganada comiendo plantas. Las que están a 0 nunca sobreviven. Necesita metabolismo.",
      ca: "Ordena per la massa guanyada menjant plantes. Les que són a 0 mai no sobreviuen. Necessita metabolisme.",
    },
    goal: {
      en: "those that eat the most plant mass survive.",
      es: "sobreviven las que comen más masa vegetal.",
      ca: "sobreviuen les que mengen més massa vegetal.",
    },
    fitness: { label: { en: "Plant mass eaten", es: "Masa vegetal comida", ca: "Massa vegetal menjada" } },
  },
  AnimalMassEatenRanking: {
    label: { en: "Animal Mass Eaten", es: "Masa animal comida", ca: "Massa animal menjada" },
    description: {
      en: "Ranks by the mass gained eating other animals. Those at 0 never survive. Needs metabolism.",
      es: "Ordena por la masa ganada comiendo otros animales. Las que están a 0 nunca sobreviven. Necesita metabolismo.",
      ca: "Ordena per la massa guanyada menjant altres animals. Les que són a 0 mai no sobreviuen. Necessita metabolisme.",
    },
    goal: {
      en: "those that eat the most animal mass survive.",
      es: "sobreviven las que comen más masa animal.",
      ca: "sobreviuen les que mengen més massa animal.",
    },
    fitness: { label: { en: "Animal mass eaten", es: "Masa animal comida", ca: "Massa animal menjada" } },
  },
  PreyCaughtRanking: {
    label: { en: "Prey Caught", es: "Presas cazadas", ca: "Preses caçades" },
    description: {
      en: "Ranks by the animals killed, and those with the same kills by how close they end to a prey. The fitness is the prey caught by all of them. Meant for hunters among fixed prey.",
      es: "Ordena por los animales matados y, a igualdad, por lo cerca que acaban de una presa. La aptitud son las presas cazadas por todas ellas. Pensado para cazadores entre presas fijas.",
      ca: "Ordena pels animals matats i, a igualtat, per com de prop acaben d'una presa. L'aptitud són les preses caçades per totes elles. Pensat per a caçadors entre preses fixes.",
    },
    goal: {
      en: "those that catch the most prey survive.",
      es: "sobreviven las que cazan más presas.",
      ca: "sobreviuen les que cacen més preses.",
    },
    fitness: { label: { en: "Prey caught", es: "Presas cazadas", ca: "Preses caçades" } },
  },
  HuntingEfficiencyRanking: {
    label: { en: "Hunting Efficiency", es: "Eficiencia de caza", ca: "Eficiència de caça" },
    description: {
      en: "Ranks by the animals killed per attack. Those with fewer than 3 kills come last, by kills and by how close they end to a prey. Use it with metabolism: without it every attack kills.",
      es: "Ordena por los animales matados por ataque. Las que han matado menos de 3 van al final, por presas y por lo cerca que acaban de una. Úsalo con metabolismo: sin él todos los ataques matan.",
      ca: "Ordena pels animals matats per atac. Les que n'han matat menys de 3 van al final, per preses i per com de prop n'acaben d'una. Fes-lo servir amb metabolisme: sense, tots els atacs maten.",
    },
    goal: {
      en: "those that kill the most prey per attack survive.",
      es: "sobreviven las que matan más presas por ataque.",
      ca: "sobreviuen les que maten més preses per atac.",
    },
    fitness: { label: { en: "Hunting efficiency", es: "Eficiencia de caza", ca: "Eficiència de caça" }, unit: { en: "%", es: "%", ca: "%" } },
  },
  EnergyEfficiencyRanking: {
    label: { en: "Energy Efficiency", es: "Eficiencia energética", ca: "Eficiència energètica" },
    description: {
      en: "Ranks by the mass gained for each unit spent living, thinking, moving and attacking. Those at 0 never survive. Needs metabolism.",
      es: "Ordena por la masa ganada por cada unidad gastada en vivir, pensar, moverse y atacar. Las que están a 0 nunca sobreviven. Necesita metabolismo.",
      ca: "Ordena per la massa guanyada per cada unitat gastada a viure, pensar, moure's i atacar. Les que són a 0 mai no sobreviuen. Necessita metabolisme.",
    },
    goal: {
      en: "those that gain the most mass for what they spend survive.",
      es: "sobreviven las que ganan más masa para lo que gastan.",
      ca: "sobreviuen les que guanyen més massa per al que gasten.",
    },
    fitness: { label: { en: "Energy efficiency", es: "Eficiencia energética", ca: "Eficiència energètica" }, unit: { en: "%", es: "%", ca: "%" } },
  },
  MostChildrenRanking: {
    label: { en: "Most Children", es: "Más hijos", ca: "Més fills" },
    description: {
      en: "Ranks by the children they had with the Reproduction action. Those at 0 never survive. Needs metabolism.",
      es: "Ordena por los hijos que han tenido con la acción Reproduction. Las que están a 0 nunca sobreviven. Necesita metabolismo.",
      ca: "Ordena pels fills que han tingut amb l'acció Reproduction. Les que són a 0 mai no sobreviuen. Necessita metabolisme.",
    },
    goal: {
      en: "those that have the most children survive.",
      es: "sobreviven las que tienen más hijos.",
      ca: "sobreviuen les que tenen més fills.",
    },
    fitness: { label: { en: "Most children", es: "Más hijos", ca: "Més fills" } },
  },
  GeneTraitRanking: {
    label: { en: "Gene Trait", es: "Gen de rasgo", ca: "Gen de tret" },
    description: {
      en: "Ranks by the value of a trait gene (Stamina, Mass at birth, Detect radius or Oscillator period). The trait's action must be enabled, or the survivors are picked at random.",
      es: "Ordena por el valor de un gen de rasgo (resistencia, masa al nacer, radio de detección o periodo del oscilador). La acción del rasgo debe estar activada; si no, los supervivientes se eligen al azar.",
      ca: "Ordena pel valor d'un gen de tret (resistència, massa en néixer, radi de detecció o període de l'oscil·lador). L'acció del tret ha d'estar activada; si no, els supervivents s'escullen a l'atzar.",
    },
    goal: {
      en: "those with the highest (or lowest) value of a trait gene survive.",
      es: "sobreviven las que tienen el valor más alto (o más bajo) de un gen de rasgo.",
      ca: "sobreviuen les que tenen el valor més alt (o més baix) d'un gen de tret.",
    },
    fitness: { label: { en: "Gene trait", es: "Gen de rasgo", ca: "Gen de tret" } },
  },
  SimplestBrainRanking: {
    label: { en: "Simplest Brain", es: "Cerebro más simple", ca: "Cervell més simple" },
    description: {
      en: "Ranks by the connections the brain computes per step, the fewest first. Combine it with a filter that is a task, or brains that do nothing win.",
      es: "Ordena por las conexiones que calcula el cerebro en cada paso, primero las que menos. Combínalo con un filtro que sea una tarea; si no, ganan los cerebros que no hacen nada.",
      ca: "Ordena per les connexions que calcula el cervell en cada pas, primer les que menys. Combina'l amb un filtre que sigui una tasca; si no, guanyen els cervells que no fan res.",
    },
    goal: {
      en: "those with the simplest brains survive.",
      es: "sobreviven las de cerebro más simple.",
      ca: "sobreviuen les de cervell més simple.",
    },
    fitness: { label: { en: "Brain activity", es: "Actividad del cerebro", ca: "Activitat del cervell" }, unit: { en: "connections per step", es: "conexiones por paso", ca: "connexions per pas" } },
  },
};

/** the trait genes of the Gene Trait ranking (GENE_TRAITS), by action name */
export const GENE_TRAIT_TEXT: Record<string, Words> = {
  Stamina: { en: "Stamina", es: "Resistencia", ca: "Resistència" },
  BirthMass: { en: "Mass at birth", es: "Masa al nacer", ca: "Massa en néixer" },
  DetectRadius: { en: "Detect radius", es: "Radio de detección", ca: "Radi de detecció" },
  OscillatorPeriod: { en: "Oscillator period", es: "Periodo del oscilador", ca: "Període de l'oscil·lador" },
};

export const CONTINUOUS_GOAL: Words = {
  en: "creatures live, feed and reproduce: there is no selection between generations.",
  es: "las criaturas viven, se alimentan y se reproducen: no hay selección entre generaciones.",
  ca: "les criatures viuen, s'alimenten i es reprodueixen: no hi ha selecció entre generacions.",
};

export const POPULATION_TEXT: Record<string, Words> = {
  AsexualRandomPopulation: { en: "Asexual Random", es: "Asexual aleatoria", ca: "Asexual aleatòria" },
  AsexualZonePopulation: { en: "Asexual Zone", es: "Asexual por zonas", ca: "Asexual per zones" },
  DefaultSpeciesPopulation: { en: "Lab Species", es: "Especies del laboratorio", ca: "Espècies del laboratori" },
  PlantHerbivorePopulation: { en: "Plants and Animals", es: "Plantas y animales", ca: "Plantes i animals" },
};

export const RAIN_TEXT: Record<string, Words> = {
  rainTypeUniform: {
    en: "Uniform: the same everywhere",
    es: "Uniforme: la misma en todas partes",
    ca: "Uniforme: la mateixa a tot arreu",
  },
  rainTypeSinSin: {
    en: "Centre: most in the middle, none at the edges",
    es: "Centro: más en el medio, nada en los bordes",
    ca: "Centre: més al mig, gens a les vores",
  },
  rainTypeUniformNE: {
    en: "North-east: full in the top-right quarter, half elsewhere",
    es: "Noreste: toda en el cuarto superior derecho, la mitad en el resto",
    ca: "Nord-est: tota al quart superior dret, la meitat a la resta",
  },
  rainTypeZones: {
    en: "Zones: only on the rain areas of the map",
    es: "Zonas: solo en las áreas de lluvia del mapa",
    ca: "Zones: només a les àrees de pluja del mapa",
  },
  rainTypeSine: {
    en: "Sine: the same everywhere, rising and falling over time",
    es: "Seno: la misma en todas partes, sube y baja con el tiempo",
    ca: "Sinus: la mateixa a tot arreu, puja i baixa amb el temps",
  },
};

/** the kinds of map object, by areaType (see WorldObject); "obstacle" has none */
export const OBJECT_KIND_TEXT: Record<string, Words> = {
  "0": { en: "Reproduction area", es: "Área de reproducción", ca: "Àrea de reproducció" },
  "2": { en: "Spawn area", es: "Área de nacimiento", ca: "Àrea de naixement" },
  "1": { en: "Rain area", es: "Área de lluvia", ca: "Àrea de pluja" },
  "3": { en: "Radiation area", es: "Área de radiación", ca: "Àrea de radiació" },
  obstacle: { en: "Obstacle", es: "Obstáculo", ca: "Obstacle" },
};

/** translates options of the engine ({ value, label }) by their value; unknown ones keep their label */
export function translateOptions<O extends { value: string; label: string }>(
  options: O[], texts: Record<string, Words>, lang: keyof Words
): O[] {
  return options.map((option) => (texts[option.value] ? { ...option, label: texts[option.value][lang] } : option));
}

/** the units of the trait genes, by action name */
const GENE_TRAIT_UNIT: Record<string, Words> = {
  DetectRadius: { en: "cells", es: "celdas", ca: "cel·les" },
  OscillatorPeriod: { en: "steps", es: "pasos", ca: "passos" },
};

/** the fitness of a ranking, null when it is the survival rate; Gene Trait is named after its trait */
export function rankingFitness(ranking: string, trait: string): Fitness | null {
  if (ranking === "GeneTraitRanking" && GENE_TRAIT_TEXT[trait]) return { label: GENE_TRAIT_TEXT[trait], unit: GENE_TRAIT_UNIT[trait] };
  return RANKING_TEXT[ranking]?.fitness ?? null;
}
