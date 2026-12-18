/*
The simulations of the gallery (/galeria). Each one has a folder in public/galeria/<slug>/ with its
stages, .sim files of one run at different moments (the first one is where it starts), and a
thumbnail. Its texts are here: what it wants to show, what happens, and what to try. The initial
conditions are read from the file of the first stage (describeSimulation.ts).

To add one, see docs/user/gallery.md.
*/

export type GalleryStage = {
  /** the .sim file, in the folder of the simulation */
  file: string;
  /** the button that loads it: "Inicio", "Generación 150"… */
  label: string;
  /** the generation it starts at */
  generation: number;
};

export type GalleryEntry = {
  /** the address of its page (/galeria/<slug>) and the name of its folder */
  slug: string;
  title: string;
  /** one sentence under the title on the index */
  summary: string;
  /** the image of the card, in the folder of the simulation */
  thumbnail: string;
  /** what the simulation tries to show */
  goal: string;
  /** what happens as it runs, a paragraph each */
  development: string[];
  /** things the user can try in the app, a sentence each */
  tryIt?: string[];
  /** stages of one run, in order: the first is where it starts */
  stages: GalleryStage[];
  /** what the colours and areas of the world mean, a sentence each */
  legend?: string[];
  tags: string[];
  /** a stand-in, waiting for a simulation of its own */
  provisional?: boolean;
};

export const GALLERY: GalleryEntry[] = [
  {
    slug: "hacia-la-derecha",
    title: "Hacia la derecha",
    summary: "Las criaturas nacen arriba a la izquierda y solo se reproducen las que acaban la generación en una zona lila. En diez generaciones, un tercio aprende a ir hacia la derecha.",
    thumbnail: "thumb.png",
    goal: "Ver cómo la selección natural convierte movimientos al azar en un comportamiento útil: ir hacia un sitio que las criaturas no ven ni saben dónde está.",
    development: [
      "En la primera generación los genes son al azar: las criaturas se mueven sin rumbo y casi ninguna (2 de 500) acaba la generación en una zona de reproducción.",
      "Solo esas pocas tienen descendencia, y sus hijos heredan sus genes. En unas diez generaciones ya llega el 30 %: casi todas van hacia la derecha, a la franja estrecha del borde. La zona grande de abajo queda detrás del muro y casi ninguna la alcanza.",
      "A partir de ahí la población se estanca en torno a un tercio: la franja de la derecha se llena y muchas criaturas se quedan apoyadas encima del muro. Para llegar a la zona de abajo haría falta otra estrategia, rodear el muro, y eso puede tardar cientos de generaciones o no llegar nunca.",
    ],
    tryIt: [
      "Abre la etapa «Tras 150 generaciones» en el simulador y déjala correr cientos de generaciones más: ¿aprende alguna a rodear el muro hasta la zona de abajo?",
      "Quita el muro en el editor de mapas y empieza de nuevo: ¿cuántas llegan ahora a la zona de abajo?",
      "Baja la probabilidad de mutación a 0 en Settings: la población mejora al principio, con la variación que ya tenía, pero luego no puede seguir.",
    ],
    legend: [
      "Cada cuadrado es una criatura, con un color que depende de sus genes: cuando un tipo se extiende, el mundo se pinta de ese color.",
      "Las zonas lilas son las de reproducción; la amarilla, arriba a la izquierda, es donde nacen, y el rectángulo gris oscuro es un muro.",
    ],
    stages: [
      { file: "setup.sim", label: "Inicio", generation: 1 },
      { file: "gen-150.sim", label: "Tras 150 generaciones", generation: 151 },
    ],
    tags: ["selección natural", "movimiento"],
    provisional: true,
  },
];

export const galleryEntry = (slug: string): GalleryEntry | undefined => GALLERY.find((entry) => entry.slug === slug);

/** where the files of a simulation are served from */
export const galleryFolder = (slug: string) => `/galeria/${slug}`;
