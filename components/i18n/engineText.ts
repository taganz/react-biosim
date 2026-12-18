import { Words } from "./lang";

/*
The texts of the engine that the interface shows, by their key: the class name of a selection
method or a population strategy, the value of a rain type… The engine keeps them in English
(the headless runner and the logs use them); the interface shows them from here.
*/

type Fitness = { label: Words; unit?: Words };

const FITNESS: Record<string, Fitness> = {
  GreatestMassSelection: { label: { en: "Greatest mass", es: "Mayor masa", ca: "Massa més gran" } },
  GoalDistanceSelection: {
    label: { en: "Progress to goal", es: "Avance hacia la meta", ca: "Avanç cap a la meta" },
    unit: { en: "steps", es: "pasos", ca: "passos" },
  },
  AnimalMassEatenSelection: { label: { en: "Animal mass eaten", es: "Masa animal comida", ca: "Massa animal menjada" } },
  GreatestDistanceSelection: { label: { en: "Distance index", es: "Índice de distancia", ca: "Índex de distància" } },
  PlantMassEatenSelection: { label: { en: "Plant mass eaten", es: "Masa vegetal comida", ca: "Massa vegetal menjada" } },
  PreyCaughtSelection: { label: { en: "Prey caught", es: "Presas cazadas", ca: "Preses caçades" } },
};

/** what the control bar shows of the fitness of a selection method, by its class name */
export const fitnessText = (method: string): Fitness | null => FITNESS[method] ?? null;

type SelectionText = { label: Words; description: Words; goal: Words };

export const SELECTION_TEXT: Record<string, SelectionText> = {
  InsideReproductionAreaSelection: {
    label: { en: "Inside Reproduction Area", es: "Dentro de un área de reproducción", ca: "Dins d'una àrea de reproducció" },
    description: {
      en: "Creatures alive inside a reproduction area at the last step of the generation survive. Not available with metabolism.",
      es: "Sobreviven las criaturas vivas dentro de un área de reproducción en el último paso de la generación. No disponible con metabolismo.",
      ca: "Sobreviuen les criatures vives dins d'una àrea de reproducció en l'últim pas de la generació. No disponible amb metabolisme.",
    },
    goal: {
      en: "creatures that are inside a reproduction area when the generation ends survive.",
      es: "sobreviven las criaturas que están dentro de un área de reproducción cuando acaba la generación.",
      ca: "sobreviuen les criatures que són dins d'una àrea de reproducció quan s'acaba la generació.",
    },
  },
  GreatestDistanceSelection: {
    label: { en: "Greatest Distance (in dev)", es: "Mayor distancia (en desarrollo)", ca: "Distància més gran (en desenvolupament)" },
    description: {
      en: "The 5% of creatures with the highest distance index, which rewards long straight runs, survive.",
      es: "Sobrevive el 5 % de las criaturas con el índice de distancia más alto, que premia los recorridos largos y rectos.",
      ca: "Sobreviu el 5 % de les criatures amb l'índex de distància més alt, que premia els recorreguts llargs i rectes.",
    },
    goal: {
      en: "the 5% of creatures that travel farthest survive.",
      es: "sobrevive el 5 % de las criaturas que llegan más lejos.",
      ca: "sobreviu el 5 % de les criatures que arriben més lluny.",
    },
  },
  GoalDistanceSelection: {
    label: { en: "Goal Distance", es: "Distancia a la meta", ca: "Distància a la meta" },
    description: {
      en: "The 5% of creatures that got closest to a reproduction area, counting the steps along free cells around the obstacles (a maze), survive.",
      es: "Sobrevive el 5 % de las criaturas que más se han acercado a un área de reproducción, contando los pasos por celdas libres alrededor de los obstáculos (un laberinto).",
      ca: "Sobreviu el 5 % de les criatures que més s'han acostat a una àrea de reproducció, comptant els passos per cel·les lliures al voltant dels obstacles (un laberint).",
    },
    goal: {
      en: "the 5% of creatures that get closest to a reproduction area survive.",
      es: "sobrevive el 5 % de las criaturas que más se acercan a un área de reproducción.",
      ca: "sobreviu el 5 % de les criatures que més s'acosten a una àrea de reproducció.",
    },
  },
  GreatestMassSelection: {
    label: { en: "Greatest Mass (hervivores only)", es: "Mayor masa (solo herbívoros)", ca: "Massa més gran (només herbívors)" },
    description: {
      en: "Only animals can survive: the heaviest ones, as many as 5% of all creatures.",
      es: "Solo pueden sobrevivir animales: los más pesados, hasta el 5 % de todas las criaturas.",
      ca: "Només poden sobreviure animals: els més pesants, fins al 5 % de totes les criatures.",
    },
    goal: { en: "the heaviest animals survive.", es: "sobreviven los animales más pesados.", ca: "sobreviuen els animals més pesants." },
  },
  PlantMassEatenSelection: {
    label: { en: "Plant Mass Eaten", es: "Masa vegetal comida", ca: "Massa vegetal menjada" },
    description: {
      en: "The living creatures that gained the most mass eating plants survive, as many as 5% of all creatures. Creatures that ate no plant never survive.",
      es: "Sobreviven las criaturas vivas que más masa han ganado comiendo plantas, hasta el 5 % de todas las criaturas. Las que no han comido ninguna planta nunca sobreviven.",
      ca: "Sobreviuen les criatures vives que més massa han guanyat menjant plantes, fins al 5 % de totes les criatures. Les que no han menjat cap planta mai no sobreviuen.",
    },
    goal: {
      en: "the 5% of creatures that eat the most plant mass survive.",
      es: "sobrevive el 5 % de las criaturas que comen más masa vegetal.",
      ca: "sobreviu el 5 % de les criatures que mengen més massa vegetal.",
    },
  },
  AnimalMassEatenSelection: {
    label: { en: "Animal Mass Eaten", es: "Masa animal comida", ca: "Massa animal menjada" },
    description: {
      en: "The living creatures that gained the most mass eating other animals survive, as many as 5% of all creatures. Creatures that ate no animal never survive.",
      es: "Sobreviven las criaturas vivas que más masa han ganado comiendo otros animales, hasta el 5 % de todas las criaturas. Las que no han comido ningún animal nunca sobreviven.",
      ca: "Sobreviuen les criatures vives que més massa han guanyat menjant altres animals, fins al 5 % de totes les criatures. Les que no han menjat cap animal mai no sobreviuen.",
    },
    goal: {
      en: "the 5% of creatures that eat the most animal mass survive.",
      es: "sobrevive el 5 % de las criaturas que comen más masa animal.",
      ca: "sobreviu el 5 % de les criatures que mengen més massa animal.",
    },
  },
  AliveSelection: {
    label: { en: "Alive at the End", es: "Vivas al final", ca: "Vives al final" },
    description: {
      en: "Every creature alive at the last step of the generation survives, wherever it is. Use it with metabolism: the creatures that do not get enough water or food die before the end.",
      es: "Sobrevive toda criatura viva en el último paso de la generación, esté donde esté. Úsalo con metabolismo: las criaturas que no consiguen bastante agua o comida mueren antes del final.",
      ca: "Sobreviu tota criatura viva en l'últim pas de la generació, sigui on sigui. Fes-lo servir amb metabolisme: les criatures que no aconsegueixen prou aigua o menjar moren abans del final.",
    },
    goal: {
      en: "creatures still alive when the generation ends survive.",
      es: "sobreviven las criaturas que siguen vivas cuando acaba la generación.",
      ca: "sobreviuen les criatures que continuen vives quan s'acaba la generació.",
    },
  },
  ReproductionSelection: {
    label: { en: "Reproduction", es: "Reproducción", ca: "Reproducció" },
    description: {
      en: "Creatures born during the generation with the Reproduction action survive. The water is not reset between generations.",
      es: "Sobreviven las criaturas nacidas durante la generación con la acción Reproduction. El agua no se reinicia entre generaciones.",
      ca: "Sobreviuen les criatures nascudes durant la generació amb l'acció Reproduction. L'aigua no es reinicia entre generacions.",
    },
    goal: {
      en: "creatures born during the generation survive.",
      es: "sobreviven las criaturas nacidas durante la generación.",
      ca: "sobreviuen les criatures nascudes durant la generació.",
    },
  },
  PreyCaughtSelection: {
    label: { en: "Prey Caught", es: "Presas cazadas", ca: "Preses caçades" },
    description: {
      en: "The living creatures that killed the most animals survive, as many as 5% of the creatures that evolve; if too few killed any, the rest are picked at random. The fitness is the prey caught by all of them. Meant for hunters among fixed prey.",
      es: "Sobreviven las criaturas vivas que han matado más animales, tantas como el 5 % de las criaturas que evolucionan; si pocas han matado alguno, el resto se elige al azar. La aptitud son las presas cazadas por todas ellas. Pensado para cazadores entre presas fijas.",
      ca: "Sobreviuen les criatures vives que han matat més animals, tantes com el 5 % de les criatures que evolucionen; si poques n'han matat algun, la resta s'escull a l'atzar. L'aptitud són les preses caçades per totes elles. Pensat per a caçadors entre preses fixes.",
    },
    goal: {
      en: "the 5% of hunters that catch the most prey survive.",
      es: "sobrevive el 5 % de los cazadores que cazan más presas.",
      ca: "sobreviu el 5 % dels caçadors que cacen més preses.",
    },
  },
  RandomSelection: {
    label: { en: "Random", es: "Al azar", ca: "A l'atzar" },
    description: {
      en: "Half of the living creatures, drawn at random, survive, whatever their genes: nothing is selected, so the genes change only by chance (genetic drift).",
      es: "Sobrevive la mitad de las criaturas vivas, elegidas al azar, tengan los genes que tengan: no se selecciona nada, así que los genes solo cambian por azar (deriva genética).",
      ca: "Sobreviu la meitat de les criatures vives, escollides a l'atzar, tinguin els gens que tinguin: no se selecciona res, així que els gens només canvien per atzar (deriva genètica).",
    },
    goal: {
      en: "half of the creatures, drawn at random, survive: nothing is selected.",
      es: "sobrevive la mitad de las criaturas, elegidas al azar: no se selecciona nada.",
      ca: "sobreviu la meitat de les criatures, escollides a l'atzar: no se selecciona res.",
    },
  },
  GeneTraitSelection: {
    label: { en: "Gene Trait", es: "Gen de rasgo", ca: "Gen de tret" },
    description: {
      en: "The living creatures with the highest (or lowest) value of a trait gene (Stamina, Mass at birth, Detect radius or Oscillator period) survive, as many as 5% of all creatures. The trait's action must be enabled, or every creature has the same value and the survivors are picked at random.",
      es: "Sobreviven las criaturas vivas con el valor más alto (o más bajo) de un gen de rasgo (resistencia, masa al nacer, radio de detección o periodo del oscilador), tantas como el 5 % de todas las criaturas. La acción del rasgo debe estar activada; si no, todas las criaturas tienen el mismo valor y los supervivientes se eligen al azar.",
      ca: "Sobreviuen les criatures vives amb el valor més alt (o més baix) d'un gen de tret (resistència, massa en néixer, radi de detecció o període de l'oscil·lador), tantes com el 5 % de totes les criatures. L'acció del tret ha d'estar activada; si no, totes les criatures tenen el mateix valor i els supervivents s'escullen a l'atzar.",
    },
    goal: {
      en: "the 5% of creatures with the highest (or lowest) value of a trait gene survive.",
      es: "sobrevive el 5 % de las criaturas con el valor más alto (o más bajo) de un gen de rasgo.",
      ca: "sobreviu el 5 % de les criatures amb el valor més alt (o més baix) d'un gen de tret.",
    },
  },
};

/** the trait genes of the Gene Trait selection method (GENE_TRAITS), by action name */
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

/** the name of the fitness of each selection method (fitnessValueName), for the fitness chart */
export const FITNESS_VALUE_TEXT: Record<string, Words> = {
  GreatestMassSelection: { en: "Greatest mass", es: "Mayor masa", ca: "Massa més gran" },
  GoalDistanceSelection: { en: "Progress to the goal (steps)", es: "Avance hacia la meta (pasos)", ca: "Avanç cap a la meta (passos)" },
  AnimalMassEatenSelection: { en: "Animal mass eaten", es: "Masa animal comida", ca: "Massa animal menjada" },
  GreatestDistanceSelection: { en: "Distance index", es: "Índice de distancia", ca: "Índex de distància" },
  AliveSelection: { en: "Survival rate (%)", es: "Tasa de supervivencia (%)", ca: "Taxa de supervivència (%)" },
  InsideReproductionAreaSelection: { en: "Survival rate (%)", es: "Tasa de supervivencia (%)", ca: "Taxa de supervivència (%)" },
  ReproductionSelection: { en: "Reproduction", es: "Reproducción", ca: "Reproducció" },
  PlantMassEatenSelection: { en: "Plant mass eaten", es: "Masa vegetal comida", ca: "Massa vegetal menjada" },
  PreyCaughtSelection: { en: "Prey caught", es: "Presas cazadas", ca: "Preses caçades" },
  RandomSelection: { en: "Survival rate (%)", es: "Tasa de supervivencia (%)", ca: "Taxa de supervivència (%)" },
};
