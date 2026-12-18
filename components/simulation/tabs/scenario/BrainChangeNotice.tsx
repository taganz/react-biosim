"use client";

import { useMemo } from "react";
import useWorldValue from "@/hooks/useWorldValue";
import WorldGenerationsData from "@/simulation/generations/WorldGenerationsData";
import { countChangedBrains, decodingFromData, sameDecoding } from "@/simulation/creature/brain/geneTranslation";
import { useT } from "@/components/i18n/useLang";

type Props = { draft: WorldGenerationsData };

// What "Update simulation" does to the brains of the living creatures when the draft changes
// the enabled sensors, the enabled actions or Max neurons (see geneTranslation.ts)
export default function BrainChangeNotice({ draft }: Props) {
  const { enabledSensors, enabledActions, maxNumberNeurons } = draft;
  const t = useT();
  const draftDecoding = useMemo(
    () => decodingFromData({ enabledSensors, enabledActions, maxNumberNeurons }),
    [enabledSensors, enabledActions, maxNumberNeurons]
  );

  // -1: the genes decode the same way, nothing to say
  const changed = useWorldValue((world) => {
    const running = world.generations.geneDecoding;
    if (sameDecoding(running, draftDecoding)) return -1;
    const genomes = (function* () {
      for (const creature of world.generations.currentCreatures) yield creature.brain.genome.genes;
    })();
    return countChangedBrains(genomes, running, draftDecoding);
  }, -1);

  if (changed < 0) return null;
  if (changed === 0) {
    return (
      <p className="text-xs">
{t({ en: "\"Update simulation\" keeps every brain: the genes are rewritten for the new sensors, actions and Max neurons.", es: "«Actualizar simulación» conserva todos los cerebros: los genes se reescriben para los nuevos sensores, acciones y Máximo de neuronas.", ca: "«Actualitza la simulació» conserva tots els cervells: els gens es reescriuen per als nous sensors, accions i Màxim de neurones." })}
      </p>
    );
  }
  return (
    <p className="bg-red p-2 text-xs">
{changed === 1
        ? t({ en: "\"Update simulation\" changes the brain of 1 creature: some of its genes use a sensor or action you disabled (they are deleted) or a neuron not below the new Max neurons (it connects to another neuron). The other brains are kept.", es: "«Actualizar simulación» cambia el cerebro de 1 criatura: algunos de sus genes usan un sensor o una acción que has desactivado (se eliminan) o una neurona que no está por debajo del nuevo Máximo de neuronas (se conecta a otra neurona). Los demás cerebros se conservan.", ca: "«Actualitza la simulació» canvia el cervell d'1 criatura: alguns dels seus gens fan servir un sensor o una acció que has desactivat (s'eliminen) o una neurona que no és per sota del nou Màxim de neurones (es connecta a una altra neurona). Els altres cervells es conserven." })
        : t({ en: "\"Update simulation\" changes the brain of {changed} creatures: some of their genes use a sensor or action you disabled (they are deleted) or a neuron not below the new Max neurons (it connects to another neuron). The other brains are kept.", es: "«Actualizar simulación» cambia el cerebro de {changed} criaturas: algunos de sus genes usan un sensor o una acción que has desactivado (se eliminan) o una neurona que no está por debajo del nuevo Máximo de neuronas (se conecta a otra neurona). Los demás cerebros se conservan.", ca: "«Actualitza la simulació» canvia el cervell de {changed} criatures: alguns dels seus gens fan servir un sensor o una acció que has desactivat (s'eliminen) o una neurona que no és per sota del nou Màxim de neurones (es connecta a una altra neurona). Els altres cervells es conserven." }, { changed })}
    </p>
  );
}
