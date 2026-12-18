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
];

export const galleryEntry = (slug: string): GalleryEntry | undefined => GALLERY.find((entry) => entry.slug === slug);

/** where the files of a simulation are served from */
export const galleryFolder = (slug: string) => `/galeria/${slug}`;
