"use client";

import { useContext } from "react";
import { useAtomValue } from "jotai";
import { FaFlask } from "react-icons/fa";
import Button from "@/components/global/Button";
import { tabsContext } from "@/components/global/tabs/Tabs";
import { simulationDataAtom } from "../../store";
import { creaturesBySpecies } from "@/simulation/generations/population/DefaultSpeciesPopulation";
import { Generation1Entry } from "@/simulation/lab/labGeneration1";
import { LAB_TAB_INDEX } from "../lab/labTab";

// What generation 1 of the Default Species strategy is made of: the species marked in the Lab tab,
// whose copy the draft keeps in constants.POPULATION_DEFAULT_SPECIES
export default function Generation1Summary() {
  const simulationData = useAtomValue(simulationDataAtom);
  const { setCurrentIndex } = useContext(tabsContext);
  const species: Generation1Entry[] = simulationData.constants?.POPULATION_DEFAULT_SPECIES ?? [];
  const counts = creaturesBySpecies(species, simulationData.worldGenerationsData.initialPopulation);

  return (
    <div className="flex flex-col items-start gap-2 rounded-md border border-grey-mid p-3 text-sm">
      <p className="text-xs">
        Generation 1 is made of the species marked &quot;Generation 1&quot; in the Lab tab, with the creatures their
        Share gives them there, copied without mutation. Later generations are children of the survivors, as in
        Asexual Zone.
      </p>
      {species.length > 0 ? (
        <p className="text-xs tabular-nums">
          {species.map((entry, index) => `${entry.name || `Species ${index + 1}`} (${counts[index]})`).join(", ")}
        </p>
      ) : (
        <p className="bg-red p-2 text-xs">No species is marked in the lab, so generation 1 gets random genomes, as in Asexual Zone.</p>
      )}
      <Button variant="dark" icon={<FaFlask className="inline-block" />} onClick={() => setCurrentIndex(LAB_TAB_INDEX)}>
        Open the Lab tab
      </Button>
    </div>
  );
}
