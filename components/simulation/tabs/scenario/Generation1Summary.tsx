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

// The species of the scenario, marked in the Lab tab, whose copy the draft keeps in
// constants.POPULATION_DEFAULT_SPECIES: those of generation 1 of the Lab Species strategy (only
// shown with it) and the fixed ones, used by every strategy. Nothing is shown without either.
export default function Generation1Summary({ defaultSpecies }: { defaultSpecies: boolean }) {
  const simulationData = useAtomValue(simulationDataAtom);
  const { setCurrentIndex } = useContext(tabsContext);
  const species: Generation1Entry[] = simulationData.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const total = simulationData.worldGenerationsData.initialPopulation;
  const fixedCounts = fixedCreaturesBySpecies(species, total);
  const fixedTotal = fixedCounts.reduce((sum, count) => sum + count, 0);
  const counts = creaturesBySpecies(species, total - fixedTotal);
  const nameOf = (entry: Generation1Entry, index: number) => entry.name || `Species ${index + 1}`;
  const generation1 = species.map((entry, index) => ({ entry, index })).filter(({ entry }) => isGeneration1(entry));
  const fixed = species.map((entry, index) => ({ entry, index })).filter(({ index }) => fixedCounts[index] > 0);
  if (!defaultSpecies && fixed.length === 0) return null;

  return (
    <div className="flex flex-col items-start gap-2 rounded-md border border-grey-mid p-3 text-sm">
      {defaultSpecies && (
        <>
          <p className="text-xs">
            Generation 1 is made of the species marked &quot;Generation 1 · Lab Species&quot; in the Lab tab, with the
            creatures their Share gives them there, copied without mutation. Later generations are children of the
            survivors, as in Asexual Zone; those of a species with Mutates unticked are exact copies.
          </p>
          {generation1.length > 0 ? (
            <p className="text-xs tabular-nums">
              {generation1.map(({ entry, index }) =>
                `${nameOf(entry, index)} (${counts[index]}${speciesMutates(entry) ? "" : ", no mutation"})`).join(", ")}
            </p>
          ) : (
            <p className="bg-red p-2 text-xs">No species is marked for generation 1 in the lab, so generation 1 gets random genomes, as in Asexual Zone.</p>
          )}
        </>
      )}
      {fixed.length > 0 && (
        <p className="text-xs tabular-nums">
          Fixed in every generation, the first one included, whatever the strategy and the selection method:{" "}
          {fixed.map(({ entry, index }) => `${nameOf(entry, index)} (${fixedCounts[index]})`).join(", ")}. The
          strategy makes the other {total - fixedTotal} creatures.
        </p>
      )}
      <Button variant="dark" icon={<FaFlask className="inline-block" />} onClick={() => setCurrentIndex(LAB_TAB_INDEX)}>
        Open the Lab tab
      </Button>
    </div>
  );
}
