"use client";

import {
  MOUNTAIN_COLOR, measureSpeciation, SPECIATION_DEFAULT_OPTIONS, SPECIATION_POPULATION, SPECIATION_SIZE, SPECIATION_STEPS,
  SPECIATION_ZONE_CELLS, speciationOverrides, SpeciationOptions, SpeciationScore,
} from "@/simulation/aula/speciationScenario";
import { ZONE_COLOR } from "@/simulation/aula/evolutionScenarios";
import type { GenerationsState } from "@/simulation/aula/GenerationsWorld";
import EvolutionApp, { EvolutionConfig, Message } from "./EvolutionApp";
import { Activity } from "./AulaUi";
import type { AulaLang } from "./aulaLang";

/*
/aula/especies (and /en/aula/especies, /ca/aula/especies), "¿Cómo nace una especie?": allopatric speciation. One
species, all with the same genes, in a world split in two halves; those in a safe zone have children,
with mutations. With a mountain between the halves, each half evolves on its own and the genes of the
two drift apart, faster when the environments differ; without it, the children are born anywhere and
the two halves keep the same genes, and adapt worse to different environments (gene flow). See
simulation/aula/speciationScenario.ts and experiments/speciation-tune.ts.
*/

const MAX_GENERATIONS = 60;

const percent = (value: number) => `${Math.round(value)} %`;

type Config = EvolutionConfig<SpeciationOptions, SpeciationScore>;
type History = GenerationsState<SpeciationScore>["history"];

const firstBelow = (history: History, threshold: number) => history.find((point) => point.sharedPercent < threshold)?.generation;

const SHARED = {
  path: "/aula/especies",
  defaultOptions: SPECIATION_DEFAULT_OPTIONS,
  overrides: speciationOverrides,
  measure: measureSpeciation,
  maxGenerations: MAX_GENERATIONS,
  showZoneNumbers: false,
} satisfies Partial<Config>;

const legend = (zone: string, mountain: string, colours: string) => (
  <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
    <span className="flex items-center gap-2">
      <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: ZONE_COLOR }} aria-hidden />
      {zone}
    </span>
    <span className="flex items-center gap-2">
      <span className="inline-block h-3 w-5 rounded-sm" style={{ background: MOUNTAIN_COLOR }} aria-hidden />
      {mountain}
    </span>
    <span>{colours}</span>
  </p>
);

const ES: Config = {
  ...SHARED,
  title: "¿Cómo nace una especie?",
  intro: (
    <>
      <p>
        Todas las criaturas empiezan siendo de <b>la misma especie</b>: tienen los mismos genes. Al final de cada generación,
        las que están en una <b>zona segura</b> (verde) tienen hijos, que heredan sus genes con alguna mutación.
      </p>
      <p>
        Elige si una <b>montaña</b> separa las dos mitades del mundo y si los <b>ambientes</b> de cada lado son iguales o
        distintos. Pulsa <b>Empezar</b> y mira si los dos lados se separan.
      </p>
    </>
  ),
  choices: [
    {
      key: "barrier",
      title: "⛰️ Barrera",
      help: "Con montaña, nadie la cruza y los hijos nacen en el lado de sus padres. Sin montaña, los hijos nacen en cualquier sitio.",
      options: [{ value: "mountain", label: "Con montaña" }, { value: "none", label: "Sin montaña" }],
    },
    {
      key: "environments",
      title: "🌍 Ambientes",
      help: "Dónde está la zona segura de cada lado.",
      options: [{ value: "different", label: "Distintos (arriba y abajo)" }, { value: "same", label: "Iguales (arriba los dos)" }],
    },
  ],
  series: [
    { key: "survivalPercent", label: "Criaturas que llegan a una zona segura", color: "#1f8a1f" },
    { key: "sharedPercent", label: "Genes en común entre los dos lados", color: "#8b3fc7" },
  ],
  chartLabel: "Gráficas del porcentaje que llega a una zona segura y de los genes en común entre los dos lados, en cada generación",
  counters: (last, state) => [
    { label: "Generación", value: String(state.generation) },
    { label: "Llegan a la zona", value: last ? percent(last.survivalPercent) : "…" },
    { label: "Genes en común", value: last ? percent(last.sharedPercent) : "100 %" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const half = firstBelow(state.history, 50);
    const apart = firstBelow(state.history, 10);
    if (half !== undefined) {
      messages.push({ kind: "info", text: <>En la generación <b>{half}</b> los dos lados ya comparten menos de la mitad de sus genes.</> });
    }
    if (apart !== undefined) {
      messages.push({
        kind: "good",
        text: <>En la generación <b>{apart}</b> los dos lados casi no comparten genes: son dos poblaciones distintas. Mira los colores: ¿son ya dos especies?</>,
      });
    }
    if (state.finished) {
      const last = state.history[state.history.length - 1];
      if (options.barrier === "none" && last && last.sharedPercent >= 50) {
        messages.push({ kind: "info", text: <>Sin montaña, al final los dos lados siguen compartiendo el <b>{percent(last.sharedPercent)}</b> de sus genes: los hijos se mezclan en cada generación.</> });
      }
      messages.push({ kind: "info", text: <>La prueba ha terminado después de {MAX_GENERATIONS} generaciones. Cambia una opción y compara con la línea gris.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>Ninguna criatura ha llegado a una zona segura: la población se ha extinguido. Pulsa <b>Preparar otra prueba</b>.</> });
    }
    return messages;
  },
  legend: legend("Zona segura", "Montaña", "Cada color de criatura es un tipo de genes."),
  activities: (
    <>
      <Activity
        number={1}
        title="Separadas por una montaña"
        questions={[
          "Al principio todas son del mismo color. ¿Qué pasa con los colores de cada lado?",
          "¿Qué hacen las de la izquierda y qué hacen las de la derecha al final?",
          "¿Cuántas generaciones tardan en no compartir casi ningún gen?",
        ]}
      >
        <p>Elige <b>Con montaña</b> y ambientes <b>Distintos</b>, y empieza.</p>
      </Activity>
      <Activity
        number={2}
        title="El mismo ambiente a los dos lados"
        questions={[
          "Si las dos zonas están arriba, ¿se separan también los genes de los dos lados? ¿Más deprisa o más despacio?",
          "Si los dos lados hacen lo mismo, ¿por qué acaban teniendo genes distintos?",
        ]}
      >
        <p>Con <b>Con montaña</b>, cambia a ambientes <b>Iguales</b>. Compara con la línea gris.</p>
      </Activity>
      <Activity
        number={3}
        title="Sin barrera"
        questions={[
          "Sin montaña, ¿los dos lados dejan de compartir genes?",
          "¿Llegan tantas a la zona segura como con la montaña? ¿Por qué cuesta adaptarse si los hijos nacen en cualquier sitio?",
        ]}
      >
        <p>Elige <b>Sin montaña</b> y ambientes <b>Distintos</b>.</p>
      </Activity>
      <Activity
        number={4}
        title="¿Dos especies?"
        questions={[
          "¿Qué tendría que pasar para que dos poblaciones sean especies distintas?",
          "Si quitáramos la montaña después de muchas generaciones, ¿podrían volver a mezclarse? ¿Qué lo impediría en la naturaleza?",
          "Piensa en un ejemplo real: islas, ríos, cordilleras…",
        ]}
      >
        <p>Repasa las tres pruebas y compáralas con lo que sabes de los pinzones de las Galápagos o de las ardillas del Gran Cañón.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        Mundo de {SPECIATION_SIZE} × {SPECIATION_SIZE} casillas, {SPECIATION_POPULATION} criaturas, {SPECIATION_STEPS} pasos por
        generación y {MAX_GENERATIONS} generaciones por prueba. La primera generación es una sola especie: todas con el mismo
        genoma de 4 genes, que se mueve al azar. Tienen hijos las que acaban en una franja segura de {SPECIATION_ZONE_CELLS} filas
        (<i>Inside Reproduction Area</i>); mutaciones de 0,03 por gen. Con montaña, dos zonas de nacimiento y los hijos nacen en la
        de sus padres (aislamiento geográfico); sin montaña, en cualquier casilla (flujo génico).
      </p>
      <p>
        <b>Genes en común:</b> se cuentan todos los genes de las criaturas de cada lado y se mide cuánto se solapan sus frecuencias
        (100 %: los dos lados llevan los mismos genes en la misma proporción; 0: ninguno en común).
      </p>
      <p>
        Qué esperar (varias pruebas de cada, con <code>experiments/speciation-tune.ts</code>; cada prueba de la página usa otro azar):
        con montaña y ambientes distintos, los genes en común suelen caer a 0 entre las generaciones 10 y 20 en la mayoría de pruebas;
        en las demás bajan poco a poco hasta el 15–40 % al final. Llega a la zona el 80–90 %. Con montaña y ambientes iguales
        caen más despacio y acaban en el 0–17 %: la separación sale de las mutaciones y el azar de cada lado. Sin montaña se
        quedan en el 80–95 %, y con ambientes distintos solo llega el 55–75 %: el flujo génico
        impide que cada lado se adapte a lo suyo.
      </p>
      <p>
        Ideas clave: especiación alopátrica; el aislamiento geográfico permite que dos poblaciones acumulen diferencias por
        selección y por azar; el flujo génico las mantiene parecidas. Limitaciones: la reproducción es asexual, así que el modelo
        no puede mostrar el aislamiento reproductivo (que dos poblaciones ya no puedan tener descendencia fértil), que es lo que
        define una especie biológica.
      </p>
    </>
  ),
};

const EN: Config = {
  ...SHARED,
  title: "How is a species born?",
  intro: (
    <>
      <p>
        All creatures start as <b>the same species</b>: they have the same genes. At the end of each generation, those in a
        <b> safe zone</b> (green) have children, which inherit their genes with the odd mutation.
      </p>
      <p>
        Choose whether a <b>mountain</b> separates the two halves of the world and whether the <b>environments</b> on each side
        are the same or different. Press <b>Start</b> and watch whether the two sides split apart.
      </p>
    </>
  ),
  choices: [
    {
      key: "barrier",
      title: "⛰️ Barrier",
      help: "With a mountain, nobody crosses it and children are born on their parents' side. Without it, children are born anywhere.",
      options: [{ value: "mountain", label: "With a mountain" }, { value: "none", label: "No mountain" }],
    },
    {
      key: "environments",
      title: "🌍 Environments",
      help: "Where the safe zone of each side is.",
      options: [{ value: "different", label: "Different (top and bottom)" }, { value: "same", label: "The same (both at the top)" }],
    },
  ],
  series: [
    { key: "survivalPercent", label: "Creatures that reach a safe zone", color: "#1f8a1f" },
    { key: "sharedPercent", label: "Genes in common between the two sides", color: "#8b3fc7" },
  ],
  chartLabel: "Charts of the percentage that reaches a safe zone and of the genes in common between the two sides, in each generation",
  counters: (last, state) => [
    { label: "Generation", value: String(state.generation) },
    { label: "Reach the zone", value: last ? percent(last.survivalPercent) : "…" },
    { label: "Genes in common", value: last ? percent(last.sharedPercent) : "100 %" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const half = firstBelow(state.history, 50);
    const apart = firstBelow(state.history, 10);
    if (half !== undefined) {
      messages.push({ kind: "info", text: <>By generation <b>{half}</b> the two sides share less than half of their genes.</> });
    }
    if (apart !== undefined) {
      messages.push({
        kind: "good",
        text: <>By generation <b>{apart}</b> the two sides share hardly any genes: they are two different populations. Look at the colours: are they two species yet?</>,
      });
    }
    if (state.finished) {
      const last = state.history[state.history.length - 1];
      if (options.barrier === "none" && last && last.sharedPercent >= 50) {
        messages.push({ kind: "info", text: <>Without a mountain, at the end the two sides still share <b>{percent(last.sharedPercent)}</b> of their genes: the children mix in every generation.</> });
      }
      messages.push({ kind: "info", text: <>The test has ended after {MAX_GENERATIONS} generations. Change an option and compare with the grey line.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>No creature reached a safe zone: the population has died out. Press <b>Set up another test</b>.</> });
    }
    return messages;
  },
  legend: legend("Safe zone", "Mountain", "Each creature colour is a type of genes."),
  activities: (
    <>
      <Activity
        number={1}
        title="Split by a mountain"
        questions={[
          "At first they are all the same colour. What happens to the colours on each side?",
          "What do the ones on the left do, and the ones on the right, at the end?",
          "How many generations does it take until they share hardly any genes?",
        ]}
      >
        <p>Choose <b>With a mountain</b> and <b>Different</b> environments, and start.</p>
      </Activity>
      <Activity
        number={2}
        title="The same environment on both sides"
        questions={[
          "If both zones are at the top, do the genes of the two sides split apart too? Faster or slower?",
          "If both sides do the same, why do they end up with different genes?",
        ]}
      >
        <p>With <b>With a mountain</b>, change to <b>The same</b> environments. Compare with the grey line.</p>
      </Activity>
      <Activity
        number={3}
        title="No barrier"
        questions={[
          "Without a mountain, do the two sides stop sharing genes?",
          "Do as many reach the safe zone as with the mountain? Why is it hard to adapt if children are born anywhere?",
        ]}
      >
        <p>Choose <b>No mountain</b> and <b>Different</b> environments.</p>
      </Activity>
      <Activity
        number={4}
        title="Two species?"
        questions={[
          "What would have to happen for two populations to be different species?",
          "If we removed the mountain after many generations, could they mix again? What would prevent it in nature?",
          "Think of a real example: islands, rivers, mountain ranges…",
        ]}
      >
        <p>Go over the three tests and compare them with what you know about the Galápagos finches or the squirrels of the Grand Canyon.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        A world of {SPECIATION_SIZE} × {SPECIATION_SIZE} cells, {SPECIATION_POPULATION} creatures, {SPECIATION_STEPS} steps per
        generation and {MAX_GENERATIONS} generations per test. The first generation is a single species: all with the same
        4-gene genome, which moves at random. Those that end in a safe strip of {SPECIATION_ZONE_CELLS} rows have children
        (<i>Inside Reproduction Area</i>); mutations of 0.03 per gene. With the mountain, two birth zones and children are born
        in their parents&rsquo; half (geographic isolation); without it, in any cell (gene flow).
      </p>
      <p>
        <b>Genes in common:</b> all the genes of the creatures on each side are counted, and the overlap of their frequencies is
        measured (100 %: both sides carry the same genes in the same proportion; 0: none in common).
      </p>
      <p>
        What to expect (several tests of each, with <code>experiments/speciation-tune.ts</code>; each test on the page uses different
        chance): with the mountain and different environments, the genes in common usually fall to 0 between generations 10
        and 20 in most tests; in the others they drop slowly to 15–40 % by the end. 80–90 % reach the zone. With the mountain
        and the same environments they fall more slowly and end at 0–17 %: the split comes from the mutations and chance on
        each side. Without the mountain they stay at 80–95 %, and with different
        environments only 55–75 % get there: gene flow stops each side adapting to its own.
      </p>
      <p>
        Key ideas: allopatric speciation; geographic isolation lets two populations build up differences by selection and by
        chance; gene flow keeps them alike. Limitations: reproduction is asexual, so the model cannot show reproductive isolation
        (two populations that can no longer have fertile offspring), which is what defines a biological species.
      </p>
    </>
  ),
};

const CA: Config = {
  ...SHARED,
  title: "Com neix una espècie?",
  intro: (
    <>
      <p>
        Totes les criatures comencen sent de <b>la mateixa espècie</b>: tenen els mateixos gens. Al final de cada generació,
        les que són en una <b>zona segura</b> (verda) tenen fills, que hereten els seus gens amb alguna mutació.
      </p>
      <p>
        Tria si una <b>muntanya</b> separa les dues meitats del món i si els <b>ambients</b> de cada costat són iguals o
        diferents. Prem <b>Comença</b> i mira si els dos costats se separen.
      </p>
    </>
  ),
  choices: [
    {
      key: "barrier",
      title: "⛰️ Barrera",
      help: "Amb muntanya, ningú no la creua i els fills neixen al costat dels seus pares. Sense muntanya, els fills neixen en qualsevol lloc.",
      options: [{ value: "mountain", label: "Amb muntanya" }, { value: "none", label: "Sense muntanya" }],
    },
    {
      key: "environments",
      title: "🌍 Ambients",
      help: "On és la zona segura de cada costat.",
      options: [{ value: "different", label: "Diferents (a dalt i a baix)" }, { value: "same", label: "Iguals (a dalt tots dos)" }],
    },
  ],
  series: [
    { key: "survivalPercent", label: "Criatures que arriben a una zona segura", color: "#1f8a1f" },
    { key: "sharedPercent", label: "Gens en comú entre els dos costats", color: "#8b3fc7" },
  ],
  chartLabel: "Gràfiques del percentatge que arriba a una zona segura i dels gens en comú entre els dos costats, a cada generació",
  counters: (last, state) => [
    { label: "Generació", value: String(state.generation) },
    { label: "Arriben a la zona", value: last ? percent(last.survivalPercent) : "…" },
    { label: "Gens en comú", value: last ? percent(last.sharedPercent) : "100 %" },
  ],
  messages: (state, options) => {
    const messages: Message[] = [];
    const half = firstBelow(state.history, 50);
    const apart = firstBelow(state.history, 10);
    if (half !== undefined) {
      messages.push({ kind: "info", text: <>A la generació <b>{half}</b> els dos costats ja comparteixen menys de la meitat dels seus gens.</> });
    }
    if (apart !== undefined) {
      messages.push({
        kind: "good",
        text: <>A la generació <b>{apart}</b> els dos costats gairebé no comparteixen gens: són dues poblacions diferents. Mira els colors: ja són dues espècies?</>,
      });
    }
    if (state.finished) {
      const last = state.history[state.history.length - 1];
      if (options.barrier === "none" && last && last.sharedPercent >= 50) {
        messages.push({ kind: "info", text: <>Sense muntanya, al final els dos costats continuen compartint el <b>{percent(last.sharedPercent)}</b> dels seus gens: els fills es barregen a cada generació.</> });
      }
      messages.push({ kind: "info", text: <>La prova ha acabat després de {MAX_GENERATIONS} generacions. Canvia una opció i compara-ho amb la línia grisa.</> });
    }
    if (state.extinct) {
      messages.push({ kind: "bad", text: <>Cap criatura no ha arribat a una zona segura: la població s’ha extingit. Prem <b>Prepara una altra prova</b>.</> });
    }
    return messages;
  },
  legend: legend("Zona segura", "Muntanya", "Cada color de criatura és un tipus de gens."),
  activities: (
    <>
      <Activity
        number={1}
        title="Separades per una muntanya"
        questions={[
          "Al principi totes són del mateix color. Què passa amb els colors de cada costat?",
          "Què fan les de l'esquerra i què fan les de la dreta al final?",
          "Quantes generacions triguen a no compartir gairebé cap gen?",
        ]}
      >
        <p>Tria <b>Amb muntanya</b> i ambients <b>Diferents</b>, i comença.</p>
      </Activity>
      <Activity
        number={2}
        title="El mateix ambient als dos costats"
        questions={[
          "Si les dues zones són a dalt, se separen també els gens dels dos costats? Més de pressa o més a poc a poc?",
          "Si els dos costats fan el mateix, per què acaben tenint gens diferents?",
        ]}
      >
        <p>Amb <b>Amb muntanya</b>, canvia a ambients <b>Iguals</b>. Compara-ho amb la línia grisa.</p>
      </Activity>
      <Activity
        number={3}
        title="Sense barrera"
        questions={[
          "Sense muntanya, els dos costats deixen de compartir gens?",
          "N'arriben tantes a la zona segura com amb la muntanya? Per què costa adaptar-se si els fills neixen en qualsevol lloc?",
        ]}
      >
        <p>Tria <b>Sense muntanya</b> i ambients <b>Diferents</b>.</p>
      </Activity>
      <Activity
        number={4}
        title="Dues espècies?"
        questions={[
          "Què hauria de passar perquè dues poblacions siguin espècies diferents?",
          "Si traguéssim la muntanya després de moltes generacions, podrien tornar a barrejar-se? Què ho impediria a la natura?",
          "Pensa en un exemple real: illes, rius, serralades…",
        ]}
      >
        <p>Repassa les tres proves i compara-les amb el que saps dels pinsans de les Galápagos o dels esquirols del Gran Canyó.</p>
      </Activity>
    </>
  ),
  teacher: (
    <>
      <p>
        Món de {SPECIATION_SIZE} × {SPECIATION_SIZE} caselles, {SPECIATION_POPULATION} criatures, {SPECIATION_STEPS} passos per
        generació i {MAX_GENERATIONS} generacions per prova. La primera generació és una sola espècie: totes amb el mateix
        genoma de 4 gens, que es mou a l’atzar. Tenen fills les que acaben en una franja segura de {SPECIATION_ZONE_CELLS} files
        (<i>Inside Reproduction Area</i>); mutacions de 0,03 per gen. Amb muntanya, dues zones de naixement i els fills neixen a la
        dels seus pares (aïllament geogràfic); sense muntanya, en qualsevol casella (flux gènic).
      </p>
      <p>
        <b>Gens en comú:</b> es compten tots els gens de les criatures de cada costat i es mesura quant se superposen les seves
        freqüències (100 %: els dos costats porten els mateixos gens en la mateixa proporció; 0: cap en comú).
      </p>
      <p>
        Què esperar (diverses proves de cada, amb <code>experiments/speciation-tune.ts</code>; cada prova de la pàgina fa servir un
        altre atzar): amb muntanya i ambients diferents, els gens en comú solen caure a 0 entre les generacions 10 i 20 en la
        majoria de proves; en les altres baixen a poc a poc fins al 15–40 % al final. Arriba a la zona el 80–90 %. Amb muntanya i
        ambients iguals cauen més a poc a poc i acaben al 0–17 %: la separació surt de les mutacions i l’atzar de cada costat.
        Sense muntanya es queden al 80–95 %, i amb ambients diferents només hi arriba el 55–75 %: el flux gènic impedeix que cada
        costat s’adapti al que li toca.
      </p>
      <p>
        Idees clau: especiació al·lopàtrica; l’aïllament geogràfic permet que dues poblacions acumulin diferències per
        selecció i per atzar; el flux gènic les manté semblants. Limitacions: la reproducció és asexual, així que el model
        no pot mostrar l’aïllament reproductiu (que dues poblacions ja no puguin tenir descendència fèrtil), que és el que
        defineix una espècie biològica.
      </p>
    </>
  ),
};

const CONFIGS: Record<AulaLang, Config> = { es: ES, en: EN, ca: CA };

export default function SpeciationApp({ lang = "es" }: { lang?: AulaLang }) {
  return <EvolutionApp config={CONFIGS[lang]} lang={lang} />;
}
