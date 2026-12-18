"use client";

import { useAtomValue, useAtom, useSetAtom } from "jotai";
import { worldControllerAtom, selectedSpeciesAtom, selectedCreatureAtom, selectedCellAtom, userSelectCreatureAtom } from "../../store";
import { useEffect, useMemo, useState } from "react";
import { WorldEvents } from "@/simulation/events/WorldEvents";
import classNames from "classnames";
import { Species, speciesGenome } from "../../../../simulation/creature/Species";
import SelectedSpecies from "./SelectedSpecies";
import SpeciesButton from "./SpeciesButton";
import PopulationSummary from "./PopulationSummary";
import AnimalGenomeSummary from "./AnimalGenomeSummary";
import CreatureIdSearch from "./CreatureIdSearch";
import SpeciesFilter from "./SpeciesFilter";
import SpeciesOrder, { SpeciesOrderKey } from "./SpeciesOrder";
import {
  getEnabledSensorAndActionNames,
  getUsedSensorsAndActions,
} from "@/simulation/creature/brain/Helpers/networkLabels";
import { useT } from "@/components/i18n/useLang";

const TOP_SPECIES = 5;

export default function PopulationPanel() {
  const worldController = useAtomValue(worldControllerAtom);

  // bumped at the start of each generation, so the species are computed again
  const [generationKey, setGenerationKey] = useState(0);
  // shared with SimulationCanvas, which selects the species of the clicked creature
  const [selectedSpecies, setSelectedSpecies] = useAtom(selectedSpeciesAtom);
  const [selectedCreature, setSelectedCreature] = useAtom(selectedCreatureAtom);
  const userSelectCreature = useSetAtom(userSelectCreatureAtom);
  const setSelectedCell = useSetAtom(selectedCellAtom);
  const t = useT();

  // selecting a species also selects one of its creatures, so its live values and ring are
  // shown. The current creature is kept when it already belongs to the species
  const selectSpecies = (clicked: Species) => {
    const keepCurrent =
      selectedCreature?.isAlive &&
      selectedCreature.speciesId === clicked.id;
    setSelectedSpecies(clicked);
    setSelectedCell(null);
    if (!keepCurrent) {
      userSelectCreature(clicked.creatures.find((creature) => creature.isAlive) ?? null);
    }
  };

  const clearSelection = () => {
    setSelectedSpecies(undefined);
    setSelectedCreature(null);
  };

  // create species[], order by population
  const species = useMemo(() => {
    if (!worldController) return [];

    const creatureMap = new Map<string, Species>();

    // Create the species from the creature list
    for (
      let creatureIdx = 0;
      creatureIdx < worldController.generations.currentCreatures.length;
      creatureIdx++
    ) {
      const creature = worldController.generations.currentCreatures[creatureIdx];
      // a species is a lineage: two species can have the same genome
      let species: Species | undefined = creatureMap.get(creature.speciesId);
      if (!species) {
        species = new Species(speciesGenome(creature).clone(), [], creature.speciesId, creature.speciesParentId);
        creatureMap.set(creature.speciesId, species);
      }

      species.creatures.push(creature);
    }

    // Order by population
    const newSpecies = Array.from(creatureMap.values()).sort(
      (a, b) => b.creatures.length - a.creatures.length
    );

    return newSpecies;
    // generationKey is not read, but a new generation has new creatures
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldController, generationKey]);

  // sensors and actions each species' network uses, for the filter
  const usedBySpecies = useMemo(
    () => new Map(species.map((s) => [s.id, getUsedSensorsAndActions(s.creatures[0])])),
    [species]
  );
  const enabledNames = useMemo(
    () =>
      species.length > 0
        ? getEnabledSensorAndActionNames(species[0].creatures[0])
        : { sensors: [], actions: [] },
    [species]
  );

  const [sensorFilter, setSensorFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [order, setOrder] = useState<SpeciesOrderKey>("creatures");
  // species is ordered by population and the sort is stable, so that breaks the ties
  const orderedSpecies = useMemo(() => {
    if (order === "genomeSize") {
      return [...species].sort((a, b) => b.genome.genes.length - a.genome.genes.length);
    }
    if (order === "distance" && worldController) {
      // the distances of the last generation, computed once when it ended. A species that is new
      // in this generation takes the distance of the species it came from
      const last = worldController.generations.lastSpeciesDistances;
      const distanceOf = (s: Species) =>
        last.get(s.id) ?? (s.parentId !== null ? last.get(s.parentId) : undefined) ?? 0;
      const distances = new Map(species.map((s) => [s.id, distanceOf(s)]));
      return [...species].sort((a, b) => distances.get(b.id)! - distances.get(a.id)!);
    }
    return species;
  }, [species, order, worldController]);
  const filteredSpecies = useMemo(
    () =>
      orderedSpecies.filter((s) => {
        const used = usedBySpecies.get(s.id)!;
        return (
          (sensorFilter === "" || used.sensors.has(sensorFilter)) &&
          (actionFilter === "" || used.actions.has(actionFilter))
        );
      }),
    [orderedSpecies, usedBySpecies, sensorFilter, actionFilter]
  );
  const isFiltered = sensorFilter !== "" || actionFilter !== "";
  const renderedSpecies = filteredSpecies.slice(0, 42);
  // the Top species view compares the first species of the list
  const topSpecies = useMemo(() => filteredSpecies.slice(0, TOP_SPECIES), [filteredSpecies]);
  const topCaption = t(order === "genomeSize"
    ? { en: "The {n} species with the largest genomes", es: "Las {n} especies con los genomas más grandes", ca: "Les {n} espècies amb els genomes més grans" }
    : order === "distance"
      ? { en: "The {n} species that travelled farthest in the last generation", es: "Las {n} especies que más lejos llegaron en la última generación", ca: "Les {n} espècies que més lluny van arribar a l'última generació" }
      : { en: "The {n} species with the most creatures", es: "Las {n} especies con más criaturas", ca: "Les {n} espècies amb més criatures" },
  { n: topSpecies.length }) +
    (isFiltered ? " " + t({ en: "among those that match the filter", es: "entre las que cumplen el filtro", ca: "entre les que compleixen el filtre" }) : "") +
    ". " + t({ en: "Click a name to select that species.", es: "Haz clic en un nombre para seleccionar esa especie.", ca: "Fes clic en un nom per seleccionar aquesta espècie." });

  // Bind worldController events
  useEffect(() => {
    if (worldController) {
      const onStartGeneration = () => setGenerationKey((key) => key + 1);

      worldController.events.addEventListener(
        WorldEvents.startGeneration,
        onStartGeneration
      );

      return () => {
        worldController.events.removeEventListener(
          WorldEvents.startGeneration,
          onStartGeneration
        );
      };
    }
  }, [worldController]);

  return (
    <div className="flex flex-col gap-6">
      <PopulationSummary speciesCount={species.length} />
      <AnimalGenomeSummary />
      <CreatureIdSearch />
      <SpeciesFilter
        sensors={enabledNames.sensors}
        actions={enabledNames.actions}
        sensor={sensorFilter}
        action={actionFilter}
        onSensorChange={setSensorFilter}
        onActionChange={setActionFilter}
        message={
          isFiltered
            ? t({ en: "{n} of {total} species match", es: "{n} de {total} especies cumplen el filtro", ca: "{n} de {total} espècies compleixen el filtre" }, { n: filteredSpecies.length, total: species.length }) +
              (filteredSpecies.length > renderedSpecies.length
                ? ", " + t(order === "genomeSize"
                  ? { en: "showing the {n} with the largest genomes.", es: "se muestran las {n} con los genomas más grandes.", ca: "es mostren les {n} amb els genomes més grans." }
                  : order === "distance"
                    ? { en: "showing the {n} that travelled farthest.", es: "se muestran las {n} que más lejos llegaron.", ca: "es mostren les {n} que més lluny van arribar." }
                    : { en: "showing the {n} largest.", es: "se muestran las {n} más numerosas.", ca: "es mostren les {n} més nombroses." },
                { n: renderedSpecies.length })
                : ".")
            : ""
        }
      />
      <SpeciesOrder order={order} onChange={setOrder} />

      <div className="flex gap-4">
        <div className="min-w-0 grow">
          <SelectedSpecies
            selectedSpecies={selectedSpecies}
            topSpecies={topSpecies}
            topCaption={topCaption}
            onSelectSpecies={selectSpecies}
          />
        </div>

        <div className="flex shrink-0 flex-col gap-1">
          <p id="species-list-heading" className="max-w-24 text-xs">
            <b>{t({ en: "Species", es: "Especies", ca: "Espècies" })}</b>: {t({ en: "the number is how many creatures it has", es: "el número es cuántas criaturas tiene", ca: "el nombre és quantes criatures té" })}
          </p>
          <div
            role="group"
            aria-labelledby="species-list-heading"
            className={classNames(
              "inline-grid shrink-0 overflow-y-auto pr-2 lg:grid-cols-2 2xl:grid-cols-3",
              "h-fit max-h-[75vh] lg:max-h-[65vh]"
            )}
          >
            {renderedSpecies.map((species) => {
              const isSelected = selectedSpecies?.id === species.id;

              return (
                <SpeciesButton
                  key={species.id}
                  species={species}
                  isSelected={isSelected}
                  onClick={() =>
                    isSelected ? clearSelection() : selectSpecies(species)
                  }
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

