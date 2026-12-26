import type { AulaLang } from "./aulaRoutes";

/*
The classroom experiments, in the order of the cards of /aula and of the links at the top of each
page. Without React, so that a test can check them.

To add one: its routes under app/, an entry here and its thumbnail, a square picture of its world,
in public/aula/miniaturas. If it is not in every language yet, also list it in PAGE_LANGS
(aulaRoutes.ts).
*/

type Text = Record<AulaLang, string>;

export type AulaExperiment = {
  /** the Spanish route of the page */
  path: string;
  /** the short name, for the links and the card */
  label: Text;
  /** what the student does or finds out, in a sentence or two */
  summary: Text;
  /** the topics of the biology course it is about */
  tags: Record<AulaLang, string[]>;
  /** the picture of the card, a file of public/aula/miniaturas */
  thumbnail: string;
};

export const AULA_THUMBNAILS = "/aula/miniaturas";

export const EXPERIMENTS: AulaExperiment[] = [
  {
    path: "/aula/ecosistema",
    label: { es: "Ecosistema", en: "Ecosystem", ca: "Ecosistema" },
    summary: {
      es: "Plantas, herbívoros y carnívoros en un mismo mundo. Cambia cuántos hay y cuánto llueve, y mira qué le pasa a la cadena trófica.",
      en: "Plants, herbivores and carnivores in one world. Change how many there are and how much it rains, and see what happens to the food chain.",
      ca: "Plantes, herbívors i carnívors en un mateix món. Canvia quants n'hi ha i quant plou, i mira què li passa a la cadena tròfica.",
    },
    tags: { es: ["ecología", "cadena trófica"], en: ["ecology", "food chain"], ca: ["ecologia", "cadena tròfica"] },
    thumbnail: "ecosistema.png",
  },
  {
    path: "/aula/poblaciones",
    label: { es: "¿Cuántos caben?", en: "How many fit?", ca: "Quants n'hi caben?" },
    summary: {
      es: "Unas pocas plantas llegan a un mundo vacío. Descubre cómo crece una población y qué le pone límite.",
      en: "A few plants reach an empty world. Find out how a population grows and what sets its limit.",
      ca: "Unes poques plantes arriben a un món buit. Descobreix com creix una població i què hi posa límit.",
    },
    tags: { es: ["ecología", "capacidad de carga"], en: ["ecology", "carrying capacity"], ca: ["ecologia", "capacitat de càrrega"] },
    thumbnail: "poblaciones.png",
  },
  {
    path: "/aula/oasis",
    label: { es: "Desierto y oasis", en: "Desert and oases", ca: "Desert i oasis" },
    summary: {
      es: "Solo llueve en los oasis. Compara uno grande con varios pequeños, provoca una sequía y observa dónde hay vida.",
      en: "It only rains on the oases. Compare a large one with several small ones, bring a drought and see where there is life.",
      ca: "Només plou als oasis. Compara'n un de gran amb uns quants de petits, provoca una sequera i observa on hi ha vida.",
    },
    tags: { es: ["ecología", "factor limitante", "hábitat"], en: ["ecology", "limiting factor", "habitat"], ca: ["ecologia", "factor limitant", "hàbitat"] },
    thumbnail: "oasis.png",
  },
  {
    path: "/aula/competencia",
    label: { es: "¿Pueden vivir juntas?", en: "Can they live together?", ca: "Poden viure juntes?" },
    summary: {
      es: "Dos especies y poco sitio para comer. Prueba con la misma comida o con comidas distintas y mira si una expulsa a la otra.",
      en: "Two species and little room to eat. Try the same food or different foods and see whether one drives the other out.",
      ca: "Dues espècies i poc lloc per menjar. Prova amb el mateix menjar o amb menjars diferents i mira si una expulsa l'altra.",
    },
    tags: { es: ["ecología", "competencia", "nicho"], en: ["ecology", "competition", "niche"], ca: ["ecologia", "competència", "nínxol"] },
    thumbnail: "competencia.png",
  },
  {
    path: "/aula/seleccion",
    label: { es: "¿Quién sobrevive?", en: "Who survives?", ca: "Qui sobreviu?" },
    summary: {
      es: "Criaturas con genes al azar y una zona segura. Solo las que llegan tienen hijos: mira cómo cambia la población.",
      en: "Creatures with random genes and a safe zone. Only those that reach it have children: see how the population changes.",
      ca: "Criatures amb gens a l'atzar i una zona segura. Només les que hi arriben tenen fills: mira com canvia la població.",
    },
    tags: { es: ["evolución", "selección natural"], en: ["evolution", "natural selection"], ca: ["evolució", "selecció natural"] },
    thumbnail: "seleccion.png",
  },
  {
    path: "/aula/laberinto",
    label: { es: "El laberinto", en: "The maze", ca: "El laberint" },
    summary: {
      es: "Nadie les enseña el camino. ¿Puede una población acabar saliendo de un laberinto, generación tras generación?",
      en: "Nobody shows them the way. Can a population end up getting out of a maze, generation after generation?",
      ca: "Ningú no els ensenya el camí. Pot una població acabar sortint d'un laberint, generació rere generació?",
    },
    tags: { es: ["evolución", "adaptación"], en: ["evolution", "adaptation"], ca: ["evolució", "adaptació"] },
    thumbnail: "laberinto.png",
  },
  {
    path: "/aula/especies",
    label: { es: "¿Cómo nace una especie?", en: "How is a species born?", ca: "Com neix una espècie?" },
    summary: {
      es: "Una sola especie y una montaña que la separa en dos. Averigua cuándo las dos mitades dejan de parecerse.",
      en: "A single species and a mountain that splits it in two. Find out when the two halves stop being alike.",
      ca: "Una sola espècie i una muntanya que la separa en dues. Esbrina quan les dues meitats deixen d'assemblar-se.",
    },
    tags: { es: ["evolución", "especiación"], en: ["evolution", "speciation"], ca: ["evolució", "especiació"] },
    thumbnail: "especies.png",
  },
  {
    path: "/aula/deriva",
    label: { es: "¿Azar o selección?", en: "Chance or selection?", ca: "Atzar o selecció?" },
    summary: {
      es: "Cuatro colores empiezan iguales. Decide si sobreviven por sorteo o por llegar a una zona segura, y compara el resultado.",
      en: "Four colours start out even. Choose whether they survive by a draw or by reaching a safe zone, and compare the result.",
      ca: "Quatre colors comencen iguals. Decideix si sobreviuen per sorteig o per arribar a una zona segura, i compara'n el resultat.",
    },
    tags: { es: ["evolución", "deriva genética"], en: ["evolution", "genetic drift"], ca: ["evolució", "deriva genètica"] },
    thumbnail: "deriva.png",
  },
  {
    path: "/aula/genes",
    label: { es: "Genes y conducta", en: "Genes and behaviour", ca: "Gens i conducta" },
    summary: {
      es: "Escribe los genes de una criatura, mira el cerebro que forman y ponla a prueba en un reto.",
      en: "Write the genes of a creature, see the brain they make and put it to the test in a challenge.",
      ca: "Escriu els gens d'una criatura, mira el cervell que formen i posa-la a prova en un repte.",
    },
    tags: { es: ["genética", "comportamiento"], en: ["genetics", "behaviour"], ca: ["genètica", "comportament"] },
    thumbnail: "genes.png",
  },
];
