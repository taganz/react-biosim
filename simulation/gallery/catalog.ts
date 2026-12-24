/*
The simulations of the gallery (/galeria). Each one has a folder in public/galeria/<slug>/ with its
stages, .sim files of one run at different moments (the first one is where it starts), and a
thumbnail. Its texts are here, in Spanish, English and Catalan: what it wants to show, what happens,
and what to try. The initial conditions are read from the file of the first stage (describeSimulation.ts).

To add one, see docs/user/gallery.md.
*/

/** a text in each language of the site: Spanish, English and Catalan */
export type GalleryLang = "es" | "en" | "ca";
export type Texts<T = string> = Record<GalleryLang, T>;

export type GalleryStage = {
  /** the .sim file, in the folder of the simulation */
  file: string;
  /** the button that loads it: "Inicio", "Generación 150"… */
  label: Texts;
  /** the generation it starts at */
  generation: number;
};

export type GalleryEntry = {
  /** the address of its page (/galeria/<slug>) and the name of its folder */
  slug: string;
  title: Texts;
  /** one sentence under the title on the index */
  summary: Texts;
  /** the image of the card, in the folder of the simulation */
  thumbnail: string;
  /** what the simulation tries to show */
  goal: Texts;
  /** what happens as it runs, a paragraph each */
  development: Texts<string[]>;
  /** things the user can try in the app, a sentence each */
  tryIt?: Texts<string[]>;
  /** stages of one run, in order: the first is where it starts */
  stages: GalleryStage[];
  /** what the colours and areas of the world mean, a sentence each */
  legend?: Texts<string[]>;
  tags: Texts<string[]>;
  /** a stand-in, waiting for a simulation of its own */
  provisional?: boolean;
};

export const GALLERY: GalleryEntry[] = [
  {
    slug: "hacia-la-derecha",
    title: { es: "Hacia la derecha", en: "To the right", ca: "Cap a la dreta" },
    summary: {
      es: "Las criaturas nacen arriba a la izquierda y solo se reproducen las que acaban la generación en una zona lila. En diez generaciones, un tercio aprende a ir hacia la derecha.",
      en: "The creatures are born at the top left and only those that end the generation in a lilac area reproduce. In ten generations, a third learn to go to the right.",
      ca: "Les criatures neixen a dalt a l'esquerra i només es reprodueixen les que acaben la generació en una zona lila. En deu generacions, un terç aprèn a anar cap a la dreta.",
    },
    thumbnail: "thumb.png",
    goal: {
      es: "Ver cómo la selección natural convierte movimientos al azar en un comportamiento útil: ir hacia un sitio que las criaturas no ven ni saben dónde está.",
      en: "To see how natural selection turns random movements into a useful behaviour: heading for a place the creatures neither see nor know the whereabouts of.",
      ca: "Veure com la selecció natural converteix moviments a l'atzar en un comportament útil: anar cap a un lloc que les criatures no veuen ni saben on és.",
    },
    development: {
      es: [
        "En la primera generación los genes son al azar: las criaturas se mueven sin rumbo y casi ninguna (2 de 500) acaba la generación en una zona de reproducción.",
        "Solo esas pocas tienen descendencia, y sus hijos heredan sus genes. En unas diez generaciones ya llega el 30 %: casi todas van hacia la derecha, a la franja estrecha del borde. La zona grande de abajo queda detrás del muro y casi ninguna la alcanza.",
        "A partir de ahí la población se estanca en torno a un tercio: la franja de la derecha se llena y muchas criaturas se quedan apoyadas encima del muro. Para llegar a la zona de abajo haría falta otra estrategia, rodear el muro, y eso puede tardar cientos de generaciones o no llegar nunca.",
      ],
      en: [
        "In the first generation the genes are random: the creatures wander aimlessly and hardly any (2 of 500) end the generation in a reproduction area.",
        "Only those few have offspring, and their children inherit their genes. In about ten generations 30 % get there: nearly all go to the right, to the narrow strip at the edge. The large area at the bottom is behind the wall and hardly any reach it.",
        "From then on the population levels off at about a third: the strip on the right fills up and many creatures stay pressed against the top of the wall. Reaching the area at the bottom would take another strategy, going round the wall, and that may take hundreds of generations or never come.",
      ],
      ca: [
        "A la primera generació els gens són a l'atzar: les criatures es mouen sense rumb i gairebé cap (2 de 500) no acaba la generació en una zona de reproducció.",
        "Només aquestes poques tenen descendència, i els seus fills hereten els seus gens. En unes deu generacions ja hi arriba el 30 %: gairebé totes van cap a la dreta, a la franja estreta de la vora. La zona gran de baix queda darrere del mur i gairebé cap no hi arriba.",
        "A partir d'aquí la població s'estanca al voltant d'un terç: la franja de la dreta s'omple i moltes criatures es queden recolzades damunt del mur. Per arribar a la zona de baix caldria una altra estratègia, envoltar el mur, i això pot trigar centenars de generacions o no arribar mai.",
      ],
    },
    tryIt: {
      es: [
        "Abre la etapa «Tras 150 generaciones» en el simulador y déjala correr cientos de generaciones más: ¿aprende alguna a rodear el muro hasta la zona de abajo?",
        "Quita el muro en el editor de mapas y empieza de nuevo: ¿cuántas llegan ahora a la zona de abajo?",
        "Baja la probabilidad de mutación a 0 en Escenario: la población mejora al principio, con la variación que ya tenía, pero luego no puede seguir.",
      ],
      en: [
        "Open the stage \u201cAfter 150 generations\u201d in the simulator and let it run for hundreds more generations: does any learn to go round the wall to the area at the bottom?",
        "Remove the wall in the map editor and start again: how many reach the area at the bottom now?",
        "Lower the mutation probability to 0 in Scenario: the population improves at first, with the variation it already had, but then it cannot go on.",
      ],
      ca: [
        "Obre l'etapa «Després de 150 generacions» al simulador i deixa-la córrer centenars de generacions més: n'aprèn alguna a envoltar el mur fins a la zona de baix?",
        "Treu el mur a l'editor de mapes i torna a començar: quantes arriben ara a la zona de baix?",
        "Baixa la probabilitat de mutació a 0 a Escenari: la població millora al principi, amb la variació que ja tenia, però després no pot continuar.",
      ],
    },
    legend: {
      es: [
        "Cada cuadrado es una criatura, con un color que depende de sus genes: cuando un tipo se extiende, el mundo se pinta de ese color.",
        "Las zonas lilas son las de reproducción; la amarilla, arriba a la izquierda, es donde nacen, y el rectángulo gris oscuro es un muro.",
      ],
      en: [
        "Each square is a creature, with a colour that depends on its genes: when a type spreads, the world turns that colour.",
        "The lilac areas are the reproduction areas; the yellow one, at the top left, is where they are born, and the dark grey rectangle is a wall.",
      ],
      ca: [
        "Cada quadrat és una criatura, amb un color que depèn dels seus gens: quan un tipus s'estén, el món es pinta d'aquest color.",
        "Les zones liles són les de reproducció; la groga, a dalt a l'esquerra, és on neixen, i el rectangle gris fosc és un mur.",
      ],
    },
    stages: [
      { file: "setup.sim", label: { es: "Inicio", en: "Start", ca: "Inici" }, generation: 1 },
      {
        file: "gen-150.sim",
        label: { es: "Tras 150 generaciones", en: "After 150 generations", ca: "Després de 150 generacions" },
        generation: 151,
      },
    ],
    tags: {
      es: ["selección natural", "movimiento"],
      en: ["natural selection", "movement"],
      ca: ["selecció natural", "moviment"],
    },
    provisional: true,
  },
  {
    slug: "plantas-herbivoros-carnivoros",
    title: {
      es: "Plantas, herbívoros y carnívoros estables",
      en: "Stable plants, herbivores and carnivores",
      ca: "Plantes, herbívors i carnívors estables",
    },
    summary: {
      es: "Una cadena alimentaria de tres especies que conviven sin que ninguna desaparezca: sus poblaciones suben y bajan, unas detrás de otras.",
      en: "A food chain of three species that live together without any of them disappearing: their populations rise and fall, one after another.",
      ca: "Una cadena alimentària de tres espècies que conviuen sense que en desaparegui cap: les seves poblacions pugen i baixen, les unes darrere de les altres.",
    },
    thumbnail: "thumb.png",
    goal: {
      es: "Ver que un ecosistema estable no es un ecosistema quieto: las plantas alimentan a los herbívoros, los herbívoros a los carnívoros, y cada población frena a la anterior. No hay mutaciones, así que nada evoluciona: todo lo que cambia es ecología.",
      en: "To see that a stable ecosystem is not a still one: the plants feed the herbivores, the herbivores feed the carnivores, and each population holds back the one before it. There are no mutations, so nothing evolves: everything that changes is ecology.",
      ca: "Veure que un ecosistema estable no és un ecosistema quiet: les plantes alimenten els herbívors, els herbívors alimenten els carnívors, i cada població frena l'anterior. No hi ha mutacions, així que res no evoluciona: tot el que canvia és ecologia.",
    },
    development: {
      es: [
        "Empieza con unas 1900 plantas, 75 herbívoros y 38 carnívoros. Con pocos animales, las plantas pasan de 5000 en tres generaciones, y los herbívoros, con comida de sobra, se multiplican hasta unos 620 en la séptima.",
        "Son demasiados: las plantas caen a unas 1350 y casi solo quedan en la zona donde nacieron los carnívoros, que mantienen a raya a los herbívoros. Los carnívoros crecen despacio, y hacia la generación 20 ya son unos 90 y los herbívoros han bajado a unos 50. Las plantas vuelven a cubrir el mundo.",
        "Desde entonces las tres especies siguen oscilando, con vaivenes más suaves que el del principio. Entre las generaciones 20 y 150 hay de 4800 a 9100 plantas, de 30 a 340 herbívoros y de 90 a 190 carnívoros, y no se extingue ninguna. Con otras dos semillas del azar, las tres también llegaron a la generación 150.",
      ],
      en: [
        "It starts with about 1900 plants, 75 herbivores and 38 carnivores. With few animals, the plants pass 5000 in three generations, and the herbivores, with food to spare, multiply to about 620 in the seventh.",
        "That is too many: the plants fall to about 1350 and are left almost only in the area where the carnivores were born, which keep the herbivores at bay. The carnivores grow slowly, and by around generation 20 there are about 90 of them and the herbivores have dropped to about 50. The plants cover the world again.",
        "From then on the three species keep oscillating, with gentler swings than the one at the start. Between generations 20 and 150 there are 4800 to 9100 plants, 30 to 340 herbivores and 90 to 190 carnivores, and none dies out. With two other random seeds, all three also reached generation 150.",
      ],
      ca: [
        "Comença amb unes 1900 plantes, 75 herbívors i 38 carnívors. Amb pocs animals, les plantes passen de 5000 en tres generacions, i els herbívors, amb menjar de sobres, es multipliquen fins a uns 620 a la setena.",
        "Són massa: les plantes cauen a unes 1350 i gairebé només en queden a la zona on van néixer els carnívors, que mantenen a ratlla els herbívors. Els carnívors creixen a poc a poc, i cap a la generació 20 ja són uns 90 i els herbívors han baixat a uns 50. Les plantes tornen a cobrir el món.",
        "Des d'aleshores les tres espècies continuen oscil·lant, amb vaivens més suaus que el del principi. Entre les generacions 20 i 150 hi ha de 4800 a 9100 plantes, de 30 a 340 herbívors i de 90 a 190 carnívors, i no se n'extingeix cap. Amb dues altres llavors de l'atzar, totes tres també van arribar a la generació 150.",
      ],
    },
    tryIt: {
      es: [
        "En la pestaña Laboratorio, quita al carnívoro la marca «Generación 1 · Especies del laboratorio» y empieza de nuevo: ¿qué les pasa a las plantas y a los herbívoros sin nadie que los cace?",
        "Baja la edad máxima en Escenario: los carnívoros mueren casi siempre de viejos. ¿Siguen siendo suficientes para frenar a los herbívoros?",
        "Sube la probabilidad de mutación en Escenario: ¿se mantiene el equilibrio cuando las especies pueden cambiar?",
      ],
      en: [
        "In the Lab tab, untick \u201cGeneration 1 · Lab Species\u201d for the carnivore and start again: what happens to the plants and the herbivores with nobody to hunt them?",
        "Lower the maximum age in Scenario: the carnivores nearly always die of old age. Are there still enough of them to hold back the herbivores?",
        "Raise the mutation probability in Scenario: does the balance hold when the species can change?",
      ],
      ca: [
        "A la pestanya Laboratori, treu al carnívor la marca «Generació 1 · Espècies del laboratori» i torna a començar: què els passa a les plantes i als herbívors sense ningú que els caci?",
        "Baixa l'edat màxima a Escenari: els carnívors moren gairebé sempre de vells. Continuen sent suficients per frenar els herbívors?",
        "Puja la probabilitat de mutació a Escenari: es manté l'equilibri quan les espècies poden canviar?",
      ],
    },
    legend: {
      es: [
        "Las plantas son verdes, los herbívoros azules y los carnívoros rojos.",
        "Las zonas azul claro son de lluvia, y el óvalo oscuro del centro es un obstáculo. Los números 2 y 3 señalan dónde nacen los carnívoros (2) y los herbívoros (3) de la primera generación; las plantas (1) nacen por casi todo el mundo.",
      ],
      en: [
        "The plants are green, the herbivores blue and the carnivores red.",
        "The light blue areas are rain areas, and the dark oval in the middle is an obstacle. The numbers 2 and 3 mark where the carnivores (2) and the herbivores (3) of the first generation are born; the plants (1) are born nearly all over the world.",
      ],
      ca: [
        "Les plantes són verdes, els herbívors blaus i els carnívors vermells.",
        "Les zones blau clar són de pluja, i l'oval fosc del centre és un obstacle. Els números 2 i 3 assenyalen on neixen els carnívors (2) i els herbívors (3) de la primera generació; les plantes (1) neixen per gairebé tot el món.",
      ],
    },
    stages: [
      { file: "setup.sim", label: { es: "Inicio", en: "Start", ca: "Inici" }, generation: 1 },
      {
        file: "gen-7.sim",
        label: { es: "Tras 7 generaciones", en: "After 7 generations", ca: "Després de 7 generacions" },
        generation: 8,
      },
      {
        file: "gen-150.sim",
        label: { es: "Tras 150 generaciones", en: "After 150 generations", ca: "Després de 150 generacions" },
        generation: 151,
      },
    ],
    tags: {
      es: ["ecología", "cadena alimentaria", "equilibrio"],
      en: ["ecology", "food chain", "balance"],
      ca: ["ecologia", "cadena alimentària", "equilibri"],
    },
  },
];

export const galleryEntry = (slug: string): GalleryEntry | undefined => GALLERY.find((entry) => entry.slug === slug);

/** where the files of a simulation are served from */
export const galleryFolder = (slug: string) => `/galeria/${slug}`;
