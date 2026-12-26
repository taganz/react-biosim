"use client";

import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import GenerationsWorld, { GenerationsSpeed, GenerationsState } from "@/simulation/aula/GenerationsWorld";
import {
  CHALLENGES, GENES_ACTIONS, GENES_COPIES, GENES_SENSORS, GENES_SIZE, GENES_STEPS, GenesAction, GenesChallenge, genesOverrides,
  GenesScore, GenesSensor, geneCode, measureGenes, mutateRules, randomRule, RuleGene, rulesToGenes,
} from "@/simulation/aula/genesScenario";
import { START_COLOR, ZONE_COLOR } from "@/simulation/aula/evolutionScenarios";
import { buildNetworkFromGenes } from "@/simulation/creature/brain/buildNetwork";
import NetworkDiagram from "@/components/simulation/tabs/population/NetworkDiagram";
import { Activity, AulaNav, BUTTON_PRIMARY, BUTTON_SECONDARY, Note, Panel, Segmented } from "./AulaUi";
import { AulaLang, AulaLangProvider } from "./aulaLang";

/*
/aula/genes (and /en/aula/genes, /ca/aula/genes), "De los genes al comportamiento": the student writes the genes of
a creature, up to three rules "if this sense, then this action, with this strength", sees the brain
they build and the code of each gene, and runs copies of it in a challenge: go to the right, go to the
top-left corner, or stay in the middle strip. A mutation button changes one thing of one gene at
random, to see that most mutations break what worked. The last attempts stay in a list, to compare;
nothing is saved. See simulation/aula/genesScenario.ts and experiments/genes-tune.ts.
*/

const MAX_ATTEMPTS = 6;
const CREATURE_COLOR = "#2348c4";

type Attempt = { challenge: GenesChallenge; rules: RuleGene[]; inGoal: number };

const DEFAULT_RULES: RuleGene[] = [
  { sensor: "Random", action: "MoveEast", weight: 4 },
  { sensor: null, action: "MoveNorth", weight: 2 },
  { sensor: null, action: "MoveNorth", weight: 2 },
];

const TEXT = {
  es: {
    title: "De los genes al comportamiento",
    intro: (
      <>
        <p>
          El comportamiento de cada criatura sale de sus <b>genes</b>. Aquí los escribes tú: cada gen es una regla
          «<b>si</b> siento esto, <b>entonces</b> hago esto, con esta fuerza».
        </p>
        <p>Elige un reto, escribe hasta tres genes y pulsa <b>Probar</b>: {GENES_COPIES} copias de tu criatura intentarán llegar a la zona verde.</p>
      </>
    ),
    challenge: "🎯 El reto",
    challenges: [
      { value: "right", label: "Ir a la derecha" },
      { value: "corner", label: "Ir a la esquina" },
      { value: "middle", label: "Quedarse en el centro" },
    ] as { value: GenesChallenge; label: string }[],
    challengeHelp: {
      right: "Nacen en el centro (amarillo). Tienen que acabar en la franja verde de la derecha.",
      corner: "Nacen en el centro. Tienen que acabar en la esquina de arriba a la izquierda.",
      middle: "Nacen en los dos lados. Tienen que ir a la franja del centro… y quedarse allí.",
    } as Record<GenesChallenge, string>,
    genesTitle: "1. Escribe los genes",
    gene: (index: number) => `Gen ${index + 1}`,
    off: "— apagado —",
    if: "Si siento",
    then: "entonces",
    strength: "con fuerza",
    strengthHelp: "Fuerza positiva: cuanto más siente, más lo hace. Negativa: lo frena. 0: el gen no hace nada.",
    sensors: {
      Random: "azar", HorizontalPosition: "posición horizontal", VerticalPosition: "posición vertical", Age: "edad", Oscillator: "oscilador",
    } as Record<GenesSensor, string>,
    sensorsHelp: (
      <>
        <b>Azar:</b> un número distinto en cada paso, entre 0 y 1. <b>Posición horizontal:</b> 0 en el borde izquierdo y 1 en
        el derecho. <b>Posición vertical:</b> 0 arriba y 1 abajo. <b>Edad:</b> 0 al nacer y 1 al final de la prueba.
        <b> Oscilador:</b> sube y baja como una ola.
      </>
    ),
    actions: {
      MoveNorth: "ir arriba", MoveSouth: "ir abajo", MoveEast: "ir a la derecha", MoveWest: "ir a la izquierda", RandomMove: "moverme al azar",
    } as Record<GenesAction, string>,
    dna: "El código de sus genes (su «ADN»):",
    noDna: "Ningún gen encendido.",
    brain: "Su cerebro",
    brainHelp: "A la izquierda, lo que siente; a la derecha, lo que hace. Verde: empuja a hacerlo; rojo: lo frena. Más gruesa, más fuerza.",
    noBrain: "Sin genes no hay cerebro: la criatura no hará nada.",
    try: "▶ Probar",
    again: "↺ Repetir",
    pause: "⏸ Pausa",
    resume: "▶ Seguir",
    mutate: "🧬 Mutación",
    randomGenes: "🎲 Genes al azar",
    mutated: (gene: number, part: string) => <>Mutación en el <b>gen {gene}</b>: ha cambiado {part}. Pulsa <b>Probar</b> para ver qué hacen ahora.</>,
    parts: { sensor: "lo que siente", action: "lo que hace", weight: "la fuerza", new: "todo: era un gen apagado" },
    observe: "2. Observa",
    step: (step: number, steps: number) => <>Paso <b>{step}</b> de {steps}</>,
    speed: "Velocidad",
    speeds: [{ value: "slow", label: "Lenta" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Rápida" }] as { value: GenerationsSpeed; label: string }[],
    previewNote: <><b>Vista previa:</b> aquí nacen. Pulsa <b>▶ Probar</b>.</>,
    result: (inGoal: number) => <>Han llegado <b>{inGoal} de {GENES_COPIES}</b> ({Math.round((inGoal / GENES_COPIES) * 100)} %).</>,
    verdict: (inGoal: number) => inGoal >= GENES_COPIES * 0.8
      ? "¡Reto superado! Prueba a cambiar un gen o pulsa Mutación: ¿lo siguen haciendo igual de bien?"
      : inGoal >= GENES_COPIES * 0.4
        ? "Casi. Prueba a cambiar la fuerza de algún gen."
        : "Todavía no. Piensa qué tendría que sentir y hacer una criatura para llegar.",
    attempts: "Tus pruebas",
    attemptsHelp: "Las últimas pruebas, para comparar. No se guardan al cerrar la página.",
    attemptRules: (rules: RuleGene[], name: (rule: RuleGene) => string) =>
      rules.filter((rule) => rule.sensor).map(name).join(" · ") || "sin genes",
    rule: (rule: RuleGene, sensors: Record<GenesSensor, string>, actions: Record<GenesAction, string>) =>
      `${sensors[rule.sensor as GenesSensor]} → ${actions[rule.action]} (${rule.weight > 0 ? "+" : ""}${rule.weight})`,
    legend: { goal: "Meta", start: "Donde nacen" },
    world: "El mundo",
    worldMap: "Mapa del mundo con las copias de tu criatura",
    activities: "Actividades",
    activitiesIntro: "Antes de cada prueba, escribe qué crees que pasará. Después compruébalo y anota lo que has visto. Lo que escribes aquí no se guarda: cópialo en tu cuaderno antes de cerrar la página.",
    teacherTitle: "Para el profesorado: el modelo",
    startError: "No se ha podido preparar la prueba. Prueba otra vez, o avisa a tu profesor o profesora.",
  },
  en: {
    title: "From genes to behaviour",
    intro: (
      <>
        <p>
          The behaviour of each creature comes from its <b>genes</b>. Here you write them: each gene is a rule
          “<b>if</b> I sense this, <b>then</b> I do this, with this strength”.
        </p>
        <p>Choose a challenge, write up to three genes and press <b>Try</b>: {GENES_COPIES} copies of your creature will try to reach the green zone.</p>
      </>
    ),
    challenge: "🎯 The challenge",
    challenges: [
      { value: "right", label: "Go right" },
      { value: "corner", label: "Go to the corner" },
      { value: "middle", label: "Stay in the middle" },
    ] as { value: GenesChallenge; label: string }[],
    challengeHelp: {
      right: "They are born in the middle (yellow). They must end in the green strip on the right.",
      corner: "They are born in the middle. They must end in the top-left corner.",
      middle: "They are born on both sides. They must go to the middle strip… and stay there.",
    } as Record<GenesChallenge, string>,
    genesTitle: "1. Write the genes",
    gene: (index: number) => `Gene ${index + 1}`,
    off: "— off —",
    if: "If I sense",
    then: "then I",
    strength: "with strength",
    strengthHelp: "Positive strength: the more it senses, the more it does it. Negative: it holds it back. 0: the gene does nothing.",
    sensors: {
      Random: "chance", HorizontalPosition: "horizontal position", VerticalPosition: "vertical position", Age: "age", Oscillator: "oscillator",
    } as Record<GenesSensor, string>,
    sensorsHelp: (
      <>
        <b>Chance:</b> a different number at each step, between 0 and 1. <b>Horizontal position:</b> 0 at the left edge and 1
        at the right one. <b>Vertical position:</b> 0 at the top and 1 at the bottom. <b>Age:</b> 0 at birth and 1 at the end
        of the test. <b>Oscillator:</b> goes up and down like a wave.
      </>
    ),
    actions: {
      MoveNorth: "go up", MoveSouth: "go down", MoveEast: "go right", MoveWest: "go left", RandomMove: "move at random",
    } as Record<GenesAction, string>,
    dna: "The code of its genes (its “DNA”):",
    noDna: "No gene is on.",
    brain: "Its brain",
    brainHelp: "On the left, what it senses; on the right, what it does. Green: pushes it to do it; red: holds it back. Thicker, stronger.",
    noBrain: "Without genes there is no brain: the creature will do nothing.",
    try: "▶ Try",
    again: "↺ Repeat",
    pause: "⏸ Pause",
    resume: "▶ Continue",
    mutate: "🧬 Mutation",
    randomGenes: "🎲 Random genes",
    mutated: (gene: number, part: string) => <>Mutation in <b>gene {gene}</b>: {part} changed. Press <b>Try</b> to see what they do now.</>,
    parts: { sensor: "what it senses", action: "what it does", weight: "the strength", new: "everything: it was a gene that was off" },
    observe: "2. Observe",
    step: (step: number, steps: number) => <>Step <b>{step}</b> of {steps}</>,
    speed: "Speed",
    speeds: [{ value: "slow", label: "Slow" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Fast" }] as { value: GenerationsSpeed; label: string }[],
    previewNote: <><b>Preview:</b> this is where they are born. Press <b>▶ Try</b>.</>,
    result: (inGoal: number) => <><b>{inGoal} of {GENES_COPIES}</b> got there ({Math.round((inGoal / GENES_COPIES) * 100)} %).</>,
    verdict: (inGoal: number) => inGoal >= GENES_COPIES * 0.8
      ? "Challenge passed! Try changing a gene or press Mutation: do they still do as well?"
      : inGoal >= GENES_COPIES * 0.4
        ? "Nearly. Try changing the strength of a gene."
        : "Not yet. Think about what a creature would have to sense and do to get there.",
    attempts: "Your tests",
    attemptsHelp: "The last tests, to compare. They are not kept when you close the page.",
    attemptRules: (rules: RuleGene[], name: (rule: RuleGene) => string) =>
      rules.filter((rule) => rule.sensor).map(name).join(" · ") || "no genes",
    rule: (rule: RuleGene, sensors: Record<GenesSensor, string>, actions: Record<GenesAction, string>) =>
      `${sensors[rule.sensor as GenesSensor]} → ${actions[rule.action]} (${rule.weight > 0 ? "+" : ""}${rule.weight})`,
    legend: { goal: "Goal", start: "Where they are born" },
    world: "The world",
    worldMap: "Map of the world with the copies of your creature",
    activities: "Activities",
    activitiesIntro: "Before each test, write what you think will happen. Then check it and write down what you saw. What you write here is not saved: copy it into your notebook before closing the page.",
    teacherTitle: "For teachers: the model",
    startError: "The test could not be set up. Try again, or tell your teacher.",
  },
  ca: {
    title: "Dels gens al comportament",
    intro: (
      <>
        <p>
          El comportament de cada criatura surt dels seus <b>gens</b>. Aquí els escrius tu: cada gen és una regla
          «<b>si</b> sento això, <b>llavors</b> faig això, amb aquesta força».
        </p>
        <p>Tria un repte, escriu fins a tres gens i prem <b>Prova</b>: {GENES_COPIES} còpies de la teva criatura intentaran arribar a la zona verda.</p>
      </>
    ),
    challenge: "🎯 El repte",
    challenges: [
      { value: "right", label: "Anar a la dreta" },
      { value: "corner", label: "Anar a la cantonada" },
      { value: "middle", label: "Quedar-se al centre" },
    ] as { value: GenesChallenge; label: string }[],
    challengeHelp: {
      right: "Neixen al centre (groc). Han d'acabar a la franja verda de la dreta.",
      corner: "Neixen al centre. Han d'acabar a la cantonada de dalt a l'esquerra.",
      middle: "Neixen als dos costats. Han d'anar a la franja del centre… i quedar-s'hi.",
    } as Record<GenesChallenge, string>,
    genesTitle: "1. Escriu els gens",
    gene: (index: number) => `Gen ${index + 1}`,
    off: "— apagat —",
    if: "Si sento",
    then: "llavors",
    strength: "amb força",
    strengthHelp: "Força positiva: com més sent, més ho fa. Negativa: ho frena. 0: el gen no fa res.",
    sensors: {
      Random: "atzar", HorizontalPosition: "posició horitzontal", VerticalPosition: "posició vertical", Age: "edat", Oscillator: "oscil·lador",
    } as Record<GenesSensor, string>,
    sensorsHelp: (
      <>
        <b>Atzar:</b> un número diferent a cada pas, entre 0 i 1. <b>Posició horitzontal:</b> 0 a la vora esquerra i 1 a
        la dreta. <b>Posició vertical:</b> 0 a dalt i 1 a baix. <b>Edat:</b> 0 en néixer i 1 al final de la prova.
        <b> Oscil·lador:</b> puja i baixa com una ona.
      </>
    ),
    actions: {
      MoveNorth: "anar amunt", MoveSouth: "anar avall", MoveEast: "anar a la dreta", MoveWest: "anar a l'esquerra", RandomMove: "moure'm a l'atzar",
    } as Record<GenesAction, string>,
    dna: "El codi dels seus gens (el seu «ADN»):",
    noDna: "Cap gen encès.",
    brain: "El seu cervell",
    brainHelp: "A l'esquerra, el que sent; a la dreta, el que fa. Verd: empeny a fer-ho; vermell: ho frena. Més gruixuda, més força.",
    noBrain: "Sense gens no hi ha cervell: la criatura no farà res.",
    try: "▶ Prova",
    again: "↺ Repeteix",
    pause: "⏸ Pausa",
    resume: "▶ Continua",
    mutate: "🧬 Mutació",
    randomGenes: "🎲 Gens a l'atzar",
    mutated: (gene: number, part: string) => <>Mutació al <b>gen {gene}</b>: ha canviat {part}. Prem <b>Prova</b> per veure què fan ara.</>,
    parts: { sensor: "el que sent", action: "el que fa", weight: "la força", new: "tot: era un gen apagat" },
    observe: "2. Observa",
    step: (step: number, steps: number) => <>Pas <b>{step}</b> de {steps}</>,
    speed: "Velocitat",
    speeds: [{ value: "slow", label: "Lenta" }, { value: "normal", label: "Normal" }, { value: "fast", label: "Ràpida" }] as { value: GenerationsSpeed; label: string }[],
    previewNote: <><b>Vista prèvia:</b> aquí neixen. Prem <b>▶ Prova</b>.</>,
    result: (inGoal: number) => <>Hi han arribat <b>{inGoal} de {GENES_COPIES}</b> ({Math.round((inGoal / GENES_COPIES) * 100)} %).</>,
    verdict: (inGoal: number) => inGoal >= GENES_COPIES * 0.8
      ? "Repte superat! Prova de canviar un gen o prem Mutació: ho continuen fent igual de bé?"
      : inGoal >= GENES_COPIES * 0.4
        ? "Gairebé. Prova de canviar la força d'algun gen."
        : "Encara no. Pensa què hauria de sentir i fer una criatura per arribar-hi.",
    attempts: "Les teves proves",
    attemptsHelp: "Les últimes proves, per comparar. No es desen en tancar la pàgina.",
    attemptRules: (rules: RuleGene[], name: (rule: RuleGene) => string) =>
      rules.filter((rule) => rule.sensor).map(name).join(" · ") || "sense gens",
    rule: (rule: RuleGene, sensors: Record<GenesSensor, string>, actions: Record<GenesAction, string>) =>
      `${sensors[rule.sensor as GenesSensor]} → ${actions[rule.action]} (${rule.weight > 0 ? "+" : ""}${rule.weight})`,
    legend: { goal: "Meta", start: "On neixen" },
    world: "El món",
    worldMap: "Mapa del món amb les còpies de la teva criatura",
    activities: "Activitats",
    activitiesIntro: "Abans de cada prova, escriu què creus que passarà. Després comprova-ho i anota el que has vist. El que escrius aquí no es desa: copia-ho al teu quadern abans de tancar la pàgina.",
    teacherTitle: "Per al professorat: el model",
    startError: "No s'ha pogut preparar la prova. Torna-ho a provar, o avisa el teu professor o professora.",
  },
};

/** the order of the senses in the lists: the simplest first */
const SENSOR_ORDER: GenesSensor[] = ["Random", "HorizontalPosition", "VerticalPosition", "Age", "Oscillator"];

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function GenesApp({ lang = "es" }: { lang?: AulaLang }) {
  const t = TEXT[lang];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<GenerationsWorld<GenesScore> | null>(null);
  const [state, setState] = useState<GenerationsState<GenesScore> | null>(null);
  const [rules, setRules] = useState<RuleGene[]>(DEFAULT_RULES);
  const [challenge, setChallenge] = useState<GenesChallenge>("right");
  const [speed, setSpeed] = useState<GenerationsSpeed>("normal");
  const [mutation, setMutation] = useState<{ index: number; part: keyof typeof t.parts } | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [error, setError] = useState<string | null>(null);
  // the rules and challenge of the run on screen, to record it when it ends
  const runRef = useRef<{ rules: RuleGene[]; challenge: GenesChallenge; recorded: boolean } | null>(null);

  const genes = useMemo(() => rulesToGenes(rules), [rules]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const world = new GenerationsWorld<GenesScore>(canvas, {
      // one colour for every copy: they all have the same genes
      measure: measureGenes, maxGenerations: 1, colorOf: () => CREATURE_COLOR, showZoneNumbers: false,
    });
    worldRef.current = world;
    const unsubscribe = world.subscribe((next) => {
      setState(next);
      const run = runRef.current;
      const score = next.history[next.history.length - 1];
      if (next.finished && score && run && !run.recorded) {
        run.recorded = true;
        setAttempts((list) => [{ challenge: run.challenge, rules: run.rules, inGoal: score.inGoal }, ...list].slice(0, MAX_ATTEMPTS));
      }
    });
    const observer = new ResizeObserver(() => world.redraw());
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      unsubscribe();
      world.destroy();
      worldRef.current = null;
    };
  }, []);

  // the copies of the genes on screen, waiting: again whenever the genes or the challenge change
  useEffect(() => {
    const world = worldRef.current;
    if (!world) return;
    runRef.current = null;
    try {
      world.startCopies(genesOverrides(challenge), genes, GENES_COPIES, true);
    } catch (problem) {
      console.warn("aula:", reason(problem));
    }
  }, [genes, challenge]);

  const run = () => {
    const world = worldRef.current;
    if (!world) return;
    try {
      if (!state?.preview) world.startCopies(genesOverrides(challenge), genes, GENES_COPIES, true);
      runRef.current = { rules: rules.map((rule) => ({ ...rule })), challenge, recorded: false };
      world.setSpeed(speed);
      world.resume();
      setError(null);
    } catch (problem) {
      setError(reason(problem));
    }
  };

  const togglePause = () => {
    const world = worldRef.current;
    if (!world || !state) return;
    if (state.running) world.pause(); else world.resume();
  };

  const changeSpeed = (value: GenerationsSpeed) => {
    setSpeed(value);
    worldRef.current?.setSpeed(value);
  };

  const setRule = (index: number, rule: RuleGene) => {
    setRules((list) => list.map((old, i) => (i === index ? rule : old)));
    setMutation(null);
  };

  const mutate = () => {
    const result = mutateRules(rules);
    setRules(result.rules);
    setMutation({ index: result.index, part: result.part });
  };

  const randomize = () => {
    setRules(rules.map(() => randomRule()));
    setMutation(null);
  };

  const preview = state === null || state.preview;
  const finished = state?.finished ?? false;
  const score = finished ? state?.history[state.history.length - 1] : undefined;
  const ruleName = (rule: RuleGene) => t.rule(rule, t.sensors, t.actions);
  const challengeName = (value: GenesChallenge) => t.challenges.find((option) => option.value === value)?.label ?? value;

  const network = useMemo(() => buildNetworkFromGenes(genes, {
    sensorCount: GENES_SENSORS.length, actionCount: GENES_ACTIONS.length, maxNeurons: 1,
  }, { Stamina: -1, BirthMass: -1, DetectRadius: -1, OscillatorPeriod: -1 }).network, [genes]);

  return (
    <AulaLangProvider lang={lang}>
    <main lang={lang} className="min-h-screen bg-[#fafaf7] text-[#1a1a1a]">
      <header className="border-b border-[#ddd] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4">
          <AulaNav current="/aula/genes" />
          <h1 className="text-2xl font-bold">{t.title}</h1>
          <div className="mt-1 space-y-1 text-[#444]">{t.intro}</div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-label={t.world}>
          <div className="relative mx-auto max-w-[55vh] lg:max-w-none">
            <canvas ref={canvasRef} className="aspect-square w-full rounded-lg border border-[#bbb] bg-world" aria-label={t.worldMap} />
            {preview && (
              <p className="absolute left-2 top-2 rounded bg-white/90 px-3 py-1 text-sm shadow" role="status">{t.previewNote}</p>
            )}
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#444]">
            <Swatch color={ZONE_COLOR}>{t.legend.goal}</Swatch>
            <Swatch color={START_COLOR}>{t.legend.start}</Swatch>
          </p>

          <Panel
            title={t.observe}
            aside={state && !preview ? <p className="tabular-nums">{t.step(finished ? state.stepsPerGen : state.step, state.stepsPerGen)}</p> : undefined}
          >
            <div className="mb-3 max-w-xs">
              <Segmented name="speed" title={t.speed} value={speed} options={t.speeds} onChange={changeSpeed} />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={run} className={BUTTON_PRIMARY}>{preview ? t.try : t.again}</button>
              {state && !preview && !finished && (
                <button type="button" onClick={togglePause} className={BUTTON_SECONDARY}>{state.running ? t.pause : t.resume}</button>
              )}
            </div>
            {state && !preview && !finished && (
              <div className="mt-3 h-2 overflow-hidden rounded bg-[#e5e5e5]" aria-hidden>
                <div className="h-full bg-[#9a9a9a]" style={{ width: `${(state.step / state.stepsPerGen) * 100}%` }} />
              </div>
            )}
            <div role="status" className="mt-3 space-y-2">
              {score && <Note kind={score.inGoal >= GENES_COPIES * 0.8 ? "good" : "info"}>{t.result(score.inGoal)} {t.verdict(score.inGoal)}</Note>}
              {error && <Note kind="bad">{t.startError} <span className="block text-xs text-[#666]">{error}</span></Note>}
            </div>
            {attempts.length > 0 && (
              <div className="mt-4">
                <h3 className="font-bold">{t.attempts}</h3>
                <p className="text-sm text-[#555]">{t.attemptsHelp}</p>
                <ol className="mt-2 space-y-1 text-sm">
                  {attempts.map((attempt, index) => (
                    <li key={attempts.length - index} className="flex gap-3 rounded border border-[#e2e2e2] bg-[#fcfcfc] px-2 py-1">
                      <span className="w-14 shrink-0 font-bold tabular-nums">{attempt.inGoal}/{GENES_COPIES}</span>
                      <span><i>{challengeName(attempt.challenge)}</i>: {t.attemptRules(attempt.rules, ruleName)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </Panel>
        </section>

        <section aria-label={t.genesTitle}>
          <Panel title={t.genesTitle}>
            <Segmented
              name="challenge"
              title={t.challenge}
              help={t.challengeHelp[challenge]}
              value={challenge}
              options={t.challenges}
              onChange={(value) => setChallenge(value)}
            />
            <p className="mb-3 text-sm text-[#555]">{t.sensorsHelp}</p>
            <ol className="space-y-3">
              {rules.map((rule, index) => (
                <li
                  key={index}
                  className={`rounded-lg border p-3 ${mutation?.index === index ? "border-[#c06000] bg-[#fff6d6]" : "border-[#ddd] bg-[#fcfcfc]"} ${rule.sensor ? "" : "opacity-80"}`}
                >
                  <div className="mb-2 flex items-baseline justify-between gap-2">
                    <span className="font-bold">{t.gene(index)}</span>
                    {rule.sensor && <code className="text-sm tabular-nums text-[#555]">{geneCode(genes[rules.slice(0, index).filter((r) => r.sensor).length])}</code>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2">
                      <span>{t.if}</span>
                      <select
                        value={rule.sensor ?? ""}
                        onChange={(event) => setRule(index, { ...rule, sensor: (event.target.value || null) as GenesSensor | null })}
                        className="min-h-11 rounded border border-[#9a9a9a] bg-white px-2"
                      >
                        <option value="">{t.off}</option>
                        {SENSOR_ORDER.map((sensor) => <option key={sensor} value={sensor}>{t.sensors[sensor]}</option>)}
                      </select>
                    </label>
                    <label className="flex items-center gap-2">
                      <span>{t.then}</span>
                      <select
                        value={rule.action}
                        disabled={!rule.sensor}
                        onChange={(event) => setRule(index, { ...rule, action: event.target.value as GenesAction })}
                        className="min-h-11 rounded border border-[#9a9a9a] bg-white px-2 disabled:opacity-50"
                      >
                        {GENES_ACTIONS.map((action) => <option key={action} value={action}>{t.actions[action]}</option>)}
                      </select>
                    </label>
                  </div>
                  <label className="mt-2 flex items-center gap-3">
                    <span>{t.strength}</span>
                    <input
                      type="range"
                      min={-4}
                      max={4}
                      step={1}
                      value={rule.weight}
                      disabled={!rule.sensor}
                      onChange={(event) => setRule(index, { ...rule, weight: Number(event.target.value) })}
                      className="flex-1 accent-[#2348c4] disabled:opacity-50"
                    />
                    <span className={`w-8 text-right font-bold tabular-nums ${rule.weight > 0 ? "text-[#1f8a1f]" : rule.weight < 0 ? "text-[#c0392b]" : ""}`}>
                      {rule.weight > 0 ? "+" : ""}{rule.weight}
                    </span>
                  </label>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-sm text-[#555]">{t.strengthHelp}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" onClick={mutate} className={BUTTON_SECONDARY}>{t.mutate}</button>
              <button type="button" onClick={randomize} className={BUTTON_SECONDARY}>{t.randomGenes}</button>
            </div>
            {mutation && <div className="mt-2"><Note kind="warning">{t.mutated(mutation.index + 1, t.parts[mutation.part])}</Note></div>}
            <p className="mt-4 text-sm">
              {t.dna}{" "}
              {genes.length > 0
                ? <code className="break-all font-bold tabular-nums">{genes.map(geneCode).join(" ")}</code>
                : <i>{t.noDna}</i>}
            </p>
          </Panel>

          <Panel title={t.brain}>
            {network.connections.length > 0 ? (
              <>
                <div className="w-full max-w-[640px]">
                  <NetworkDiagram
                    network={network}
                    sensorLabels={GENES_SENSORS.map((sensor) => t.sensors[sensor])}
                    actionLabels={GENES_ACTIONS.map((action) => t.actions[action])}
                  />
                </div>
                <p className="mt-1 text-sm text-[#555]">{t.brainHelp}</p>
              </>
            ) : <p className="text-sm">{t.noBrain}</p>}
          </Panel>
        </section>
      </div>

      <section className="mx-auto max-w-6xl px-4 pb-10" aria-labelledby="actividades">
        <h2 id="actividades" className="mb-3 text-xl font-bold">{t.activities}</h2>
        <p className="mb-4 text-[#444]">{t.activitiesIntro}</p>
        <ol className="grid gap-4 md:grid-cols-2">{ACTIVITIES[lang]}</ol>
        <details className="mt-8 rounded-lg border border-[#ddd] bg-white p-4 text-sm">
          <summary className="cursor-pointer font-bold">{t.teacherTitle}</summary>
          <div className="mt-3 space-y-3">{TEACHER[lang]}</div>
        </details>
      </section>
    </main>
    </AulaLangProvider>
  );
}

function Swatch({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-2">
      <span className="inline-block h-3 w-5 rounded-sm border border-[#888]" style={{ background: color }} aria-hidden />
      {children}
    </span>
  );
}

const columns = (box: { x: number; width: number }) => `${Math.round(box.width * GENES_SIZE)}`;

const ACTIVITIES_ES = (
  <>
    <Activity
      number={1}
      title="Un gen, una conducta"
      questions={[
        "Con el gen «azar → ir a la derecha (+4)», ¿qué hacen las copias? ¿Por qué?",
        "Cambia la fuerza a +1 y después a −4. ¿Qué cambia? ¿Qué significa una fuerza negativa?",
      ]}
    >
      <p>Reto <b>Ir a la derecha</b>. Deja el gen 1 como está y pulsa <b>Probar</b>.</p>
    </Activity>
    <Activity
      number={2}
      title="Dos genes a la vez"
      questions={[
        "¿Qué dos genes necesitas para llegar a la esquina? ¿Basta con uno?",
        "Mira el cerebro: ¿cuántas flechas tiene? ¿Qué une cada una?",
      ]}
    >
      <p>Reto <b>Ir a la esquina</b>. Enciende el gen 2 y busca una combinación que funcione.</p>
    </Activity>
    <Activity
      number={3}
      title="Las mutaciones"
      questions={[
        "De 5 mutaciones, ¿cuántas estropean lo que funcionaba? ¿Alguna lo mejora?",
        "¿Cambia el código del gen cuando hay una mutación? ¿Y cuando cambias la fuerza tú?",
      ]}
    >
      <p>Con unos genes que superen un reto, pulsa <b>Mutación</b> y prueba. Repite varias veces y apunta lo que pasa.</p>
    </Activity>
    <Activity
      number={4}
      title="Mismos genes, ¿misma conducta?"
      questions={[
        `Las ${GENES_COPIES} copias tienen exactamente los mismos genes. ¿Hacen todas lo mismo? ¿Por qué no?`,
        "Pulsa Repetir varias veces. ¿Sale siempre el mismo número?",
      ]}
    >
      <p>Usa un gen con el sentido <b>azar</b> y mira con la velocidad <b>Lenta</b> cómo se mueve cada copia.</p>
    </Activity>
    <Activity
      number={5}
      title="Quedarse en el centro"
      questions={[
        "¿Por qué no basta con un gen? ¿Qué hace falta para que se paren en el centro y no sigan hasta el borde?",
        "¿Qué fuerzas funcionan mejor? ¿Qué pasa si una es mucho más fuerte que la otra?",
      ]}
    >
      <p>Reto <b>Quedarse en el centro</b>. Pista: un gen que las empuje hacia un lado y otro, que dependa de dónde están, que las empuje hacia el otro.</p>
    </Activity>
    <Activity
      number={6}
      title="Del genotipo al fenotipo"
      questions={[
        "¿Qué es aquí el genotipo? ¿Y el fenotipo?",
        "En los seres vivos, ¿un gen es una regla tan sencilla? ¿Qué más influye en cómo se comporta un animal?",
      ]}
    >
      <p>Compara tus pruebas en la lista. Busca dos genomas distintos que den el mismo resultado.</p>
    </Activity>
  </>
);

const ACTIVITIES_EN = (
  <>
    <Activity
      number={1}
      title="One gene, one behaviour"
      questions={[
        "With the gene “chance → go right (+4)”, what do the copies do? Why?",
        "Change the strength to +1 and then to −4. What changes? What does a negative strength mean?",
      ]}
    >
      <p>Challenge <b>Go right</b>. Leave gene 1 as it is and press <b>Try</b>.</p>
    </Activity>
    <Activity
      number={2}
      title="Two genes at once"
      questions={[
        "Which two genes do you need to reach the corner? Is one enough?",
        "Look at the brain: how many arrows does it have? What does each one join?",
      ]}
    >
      <p>Challenge <b>Go to the corner</b>. Turn on gene 2 and look for a combination that works.</p>
    </Activity>
    <Activity
      number={3}
      title="Mutations"
      questions={[
        "Out of 5 mutations, how many break what worked? Does any improve it?",
        "Does the code of the gene change with a mutation? And when you change the strength yourself?",
      ]}
    >
      <p>With genes that pass a challenge, press <b>Mutation</b> and try. Repeat several times and write down what happens.</p>
    </Activity>
    <Activity
      number={4}
      title="Same genes, same behaviour?"
      questions={[
        `The ${GENES_COPIES} copies have exactly the same genes. Do they all do the same? Why not?`,
        "Press Repeat several times. Do you always get the same number?",
      ]}
    >
      <p>Use a gene with the sense <b>chance</b> and watch at <b>Slow</b> speed how each copy moves.</p>
    </Activity>
    <Activity
      number={5}
      title="Stay in the middle"
      questions={[
        "Why is one gene not enough? What is needed for them to stop in the middle and not carry on to the edge?",
        "Which strengths work best? What happens if one is much stronger than the other?",
      ]}
    >
      <p>Challenge <b>Stay in the middle</b>. Hint: one gene that pushes them one way and another, which depends on where they are, that pushes them the other way.</p>
    </Activity>
    <Activity
      number={6}
      title="From genotype to phenotype"
      questions={[
        "What is the genotype here? And the phenotype?",
        "In living things, is a gene such a simple rule? What else affects how an animal behaves?",
      ]}
    >
      <p>Compare your tests in the list. Look for two different genomes that give the same result.</p>
    </Activity>
  </>
);

const TEACHER_ES = (
  <>
    <p>
      Mundo de {GENES_SIZE} × {GENES_SIZE} casillas y {GENES_STEPS} pasos por prueba. Cada prueba corre {GENES_COPIES} copias
      exactas de la criatura, sin mutaciones, que nacen en la zona amarilla. Cuenta cuántas acaban en la zona verde.
    </p>
    <p>
      Cada gen de la página es un gen real del simulador: una conexión directa de un sentido a una acción con un peso de −4 a
      +4, sin neuronas intermedias. El código que se ve son sus 32 bits en hexadecimal: qué sentido, qué acción y qué peso.
      La salida de cada acción es la tangente hiperbólica de la suma de sus entradas, y la criatura se mueve en cada paso con
      esa probabilidad; por eso el sentido <i>azar</i> hace que copias iguales se muevan distinto.
    </p>
    <p>
      Soluciones probadas (5 pruebas de cada, con <code>experiments/genes-tune.ts</code>): <i>Ir a la derecha</i>, azar → ir a la
      derecha con cualquier fuerza positiva: 29–30 de 30. <i>Ir a la esquina</i>, azar → ir arriba (+4) y azar → ir a la
      izquierda (+4): 25–28 de 30; con un solo gen, 0. <i>Quedarse en el centro</i> (franja de {columns(CHALLENGES.middle.goal[0])} columnas;
      nacen en los dos bordes): azar → ir a la derecha (+2) y posición horizontal → ir a la izquierda (+2): 25–28 de 30; con
      +4/+2, unas 16; con +4/+4, unas 10. Cada copia se para donde las dos fuerzas se igualan, y ese punto depende de las fuerzas.
    </p>
    <p>
      Ideas clave: el genotipo (los genes) determina el fenotipo (la conducta), pero el ambiente y el azar también cuentan; la
      mayoría de las mutaciones estropean algo que funciona; un rasgo puede necesitar varios genes. Limitaciones: en los seres
      vivos un gen no es una regla de conducta; aquí es una simplificación para ver la idea.
    </p>
  </>
);

const TEACHER_EN = (
  <>
    <p>
      A world of {GENES_SIZE} × {GENES_SIZE} cells and {GENES_STEPS} steps per test. Each test runs {GENES_COPIES} exact
      copies of the creature, without mutations, born in the yellow zone. It counts how many end in the green zone.
    </p>
    <p>
      Each gene of the page is a real gene of the simulator: a direct connection from a sense to an action with a weight from
      −4 to +4, without inner neurons. The code shown is its 32 bits in hexadecimal: which sense, which action and which weight.
      The output of each action is the hyperbolic tangent of the sum of its inputs, and the creature moves at each step with
      that probability; that is why the sense <i>chance</i> makes identical copies move differently.
    </p>
    <p>
      Tested solutions (5 tests of each, with <code>experiments/genes-tune.ts</code>): <i>Go right</i>, chance → go right with any
      positive strength: 29–30 of 30. <i>Go to the corner</i>, chance → go up (+4) and chance → go left (+4): 25–28 of 30; with a
      single gene, 0. <i>Stay in the middle</i> (a strip of {columns(CHALLENGES.middle.goal[0])} columns; born at both edges): chance
      → go right (+2) and horizontal position → go left (+2): 25–28 of 30; with +4/+2, about 16; with +4/+4, about 10. Each copy
      stops where the two pushes balance, and that point depends on the strengths.
    </p>
    <p>
      Key ideas: the genotype (the genes) determines the phenotype (the behaviour), but the environment and chance also count;
      most mutations break something that works; a trait may need several genes. Limitations: in living things a gene is not
      a rule of behaviour; here it is a simplification to see the idea.
    </p>
  </>
);

const ACTIVITIES_CA = (
  <>
    <Activity
      number={1}
      title="Un gen, una conducta"
      questions={[
        "Amb el gen «atzar → anar a la dreta (+4)», què fan les còpies? Per què?",
        "Canvia la força a +1 i després a −4. Què canvia? Què vol dir una força negativa?",
      ]}
    >
      <p>Repte <b>Anar a la dreta</b>. Deixa el gen 1 com està i prem <b>Prova</b>.</p>
    </Activity>
    <Activity
      number={2}
      title="Dos gens alhora"
      questions={[
        "Quins dos gens necessites per arribar a la cantonada? N'hi ha prou amb un?",
        "Mira el cervell: quantes fletxes té? Què uneix cadascuna?",
      ]}
    >
      <p>Repte <b>Anar a la cantonada</b>. Encén el gen 2 i busca una combinació que funcioni.</p>
    </Activity>
    <Activity
      number={3}
      title="Les mutacions"
      questions={[
        "De 5 mutacions, quantes espatllen el que funcionava? N'hi ha cap que ho millori?",
        "Canvia el codi del gen quan hi ha una mutació? I quan canvies la força tu?",
      ]}
    >
      <p>Amb uns gens que superin un repte, prem <b>Mutació</b> i prova. Repeteix-ho unes quantes vegades i apunta què passa.</p>
    </Activity>
    <Activity
      number={4}
      title="Mateixos gens, mateixa conducta?"
      questions={[
        `Les ${GENES_COPIES} còpies tenen exactament els mateixos gens. Fan totes el mateix? Per què no?`,
        "Prem Repeteix unes quantes vegades. Surt sempre el mateix número?",
      ]}
    >
      <p>Fes servir un gen amb el sentit <b>atzar</b> i mira amb la velocitat <b>Lenta</b> com es mou cada còpia.</p>
    </Activity>
    <Activity
      number={5}
      title="Quedar-se al centre"
      questions={[
        "Per què no n'hi ha prou amb un gen? Què cal perquè s'aturin al centre i no continuïn fins a la vora?",
        "Quines forces funcionen millor? Què passa si una és molt més forta que l'altra?",
      ]}
    >
      <p>Repte <b>Quedar-se al centre</b>. Pista: un gen que les empenyi cap a un costat i un altre, que depengui d’on són, que les empenyi cap a l’altre.</p>
    </Activity>
    <Activity
      number={6}
      title="Del genotip al fenotip"
      questions={[
        "Què és aquí el genotip? I el fenotip?",
        "En els éssers vius, un gen és una regla tan senzilla? Què més influeix en com es comporta un animal?",
      ]}
    >
      <p>Compara les teves proves a la llista. Busca dos genomes diferents que donin el mateix resultat.</p>
    </Activity>
  </>
);

const TEACHER_CA = (
  <>
    <p>
      Món de {GENES_SIZE} × {GENES_SIZE} caselles i {GENES_STEPS} passos per prova. Cada prova fa córrer {GENES_COPIES} còpies
      exactes de la criatura, sense mutacions, que neixen a la zona groga. Compta quantes acaben a la zona verda.
    </p>
    <p>
      Cada gen de la pàgina és un gen real del simulador: una connexió directa d’un sentit a una acció amb un pes de −4 a
      +4, sense neurones intermèdies. El codi que es veu són els seus 32 bits en hexadecimal: quin sentit, quina acció i quin pes.
      La sortida de cada acció és la tangent hiperbòlica de la suma de les seves entrades, i la criatura es mou a cada pas amb
      aquesta probabilitat; per això el sentit <i>atzar</i> fa que còpies iguals es moguin diferent.
    </p>
    <p>
      Solucions provades (5 proves de cada, amb <code>experiments/genes-tune.ts</code>): <i>Anar a la dreta</i>, atzar → anar a la
      dreta amb qualsevol força positiva: 29–30 de 30. <i>Anar a la cantonada</i>, atzar → anar amunt (+4) i atzar → anar a
      l’esquerra (+4): 25–28 de 30; amb un sol gen, 0. <i>Quedar-se al centre</i> (franja de {columns(CHALLENGES.middle.goal[0])} columnes;
      neixen a les dues vores): atzar → anar a la dreta (+2) i posició horitzontal → anar a l’esquerra (+2): 25–28 de 30; amb
      +4/+2, unes 16; amb +4/+4, unes 10. Cada còpia s’atura on les dues forces s’igualen, i aquest punt depèn de les forces.
    </p>
    <p>
      Idees clau: el genotip (els gens) determina el fenotip (la conducta), però l’ambient i l’atzar també compten; la
      majoria de les mutacions espatllen alguna cosa que funciona; un tret pot necessitar uns quants gens. Limitacions: en els
      éssers vius un gen no és una regla de conducta; aquí és una simplificació per veure la idea.
    </p>
  </>
);

const ACTIVITIES: Record<AulaLang, ReactNode> = { es: ACTIVITIES_ES, en: ACTIVITIES_EN, ca: ACTIVITIES_CA };
const TEACHER: Record<AulaLang, ReactNode> = { es: TEACHER_ES, en: TEACHER_EN, ca: TEACHER_CA };
