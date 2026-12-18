"use client";

import { useContext } from "react";
import { useAtomValue } from "jotai";
import { FaFlask } from "react-icons/fa";
import Button from "@/components/global/Button";
import { tabsContext } from "@/components/global/tabs/Tabs";
import { simulationDataAtom } from "../../store";
import { creaturesBySpecies, fixedCreaturesBySpecies, isGeneration1, speciesMutates } from "@/simulation/generations/population/DefaultSpeciesPopulation";
import { Generation1Entry } from "@/simulation/lab/labGeneration1";
import { LAB_TAB_INDEX } from "../lab/labTab";
import { useT } from "@/components/i18n/useLang";

// The species of the scenario, marked in the Lab tab, whose copy the draft keeps in
// constants.POPULATION_DEFAULT_SPECIES: those of generation 1 of the Lab Species strategy (only
// shown with it) and the fixed ones, used by every strategy. Nothing is shown without either.
export default function Generation1Summary({ defaultSpecies }: { defaultSpecies: boolean }) {
  const simulationData = useAtomValue(simulationDataAtom);
  const { setCurrentIndex } = useContext(tabsContext);
  const t = useT();
  const species: Generation1Entry[] = simulationData.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const total = simulationData.worldGenerationsData.initialPopulation;
  const fixedCounts = fixedCreaturesBySpecies(species, total);
  const fixedTotal = fixedCounts.reduce((sum, count) => sum + count, 0);
  const counts = creaturesBySpecies(species, total - fixedTotal);
  const nameOf = (entry: Generation1Entry, index: number) => entry.name || t({ en: "Species {n}", es: "Especie {n}", ca: "Espècie {n}" }, { n: index + 1 });
  const generation1 = species.map((entry, index) => ({ entry, index })).filter(({ entry }) => isGeneration1(entry));
  const fixed = species.map((entry, index) => ({ entry, index })).filter(({ index }) => fixedCounts[index] > 0);
  if (!defaultSpecies && fixed.length === 0) return null;

  return (
    <div className="flex flex-col items-start gap-2 rounded-md border border-grey-mid p-3 text-sm">
      {defaultSpecies && (
        <>
          <p className="text-xs">
{t({ en: "Generation 1 is made of the species marked \"Generation 1 · Lab Species\" in the Lab tab, with the creatures their Share gives them there, copied without mutation. Later generations are children of the survivors, as in Asexual Zone; those of a species with Mutates unticked are exact copies.", es: "La generación 1 está formada por las especies marcadas «Generación 1 · Especies del laboratorio» en la pestaña Laboratorio, con las criaturas que les da allí su Proporción, copiadas sin mutación. Las generaciones siguientes son hijos de los supervivientes, como en Asexual por zonas; los de una especie con Muta desmarcado son copias exactas.", ca: "La generació 1 està formada per les espècies marcades «Generació 1 · Espècies del laboratori» a la pestanya Laboratori, amb les criatures que els dona allà la seva Proporció, copiades sense mutació. Les generacions següents són fills dels supervivents, com a Asexual per zones; els d'una espècie amb Muta desmarcat són còpies exactes." })}
          </p>
          {generation1.length > 0 ? (
            <p className="text-xs tabular-nums">
              {generation1.map(({ entry, index }) =>
                `${nameOf(entry, index)} (${counts[index]}${speciesMutates(entry) ? "" : `, ${t({ en: "no mutation", es: "sin mutación", ca: "sense mutació" })}`})`).join(", ")}
            </p>
          ) : (
            <p className="bg-red p-2 text-xs">{t({ en: "No species is marked for generation 1 in the lab, so generation 1 gets random genomes, as in Asexual Zone.", es: "Ninguna especie está marcada para la generación 1 en el laboratorio, así que la generación 1 recibe genomas aleatorios, como en Asexual por zonas.", ca: "Cap espècie no està marcada per a la generació 1 al laboratori, així que la generació 1 rep genomes aleatoris, com a Asexual per zones." })}</p>
          )}
        </>
      )}
      {fixed.length > 0 && (
        <p className="text-xs tabular-nums">
{t({ en: "Fixed in every generation, the first one included, whatever the strategy and the selection method: {list}. The strategy makes the other {others} creatures.", es: "Fijas en cada generación, la primera incluida, sean cuales sean la estrategia y el método de selección: {list}. La estrategia crea las otras {others} criaturas.", ca: "Fixes a cada generació, la primera inclosa, siguin quines siguin l'estratègia i el mètode de selecció: {list}. L'estratègia crea les altres {others} criatures." }, { list: fixed.map(({ entry, index }) => `${nameOf(entry, index)} (${fixedCounts[index]})`).join(", "), others: total - fixedTotal })}
        </p>
      )}
      <Button variant="dark" icon={<FaFlask className="inline-block" />} onClick={() => setCurrentIndex(LAB_TAB_INDEX)}>
{t({ en: "Open the Lab tab", es: "Abrir la pestaña Laboratorio", ca: "Obre la pestanya Laboratori" })}
      </Button>
    </div>
  );
}
