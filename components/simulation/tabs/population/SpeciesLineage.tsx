"use client";

import { useAtomValue, useSetAtom } from "jotai";
import Button from "@/components/global/Button";
import useWorldValue from "@/hooks/useWorldValue";
import { Species } from "@/simulation/creature/Species";
import { selectedSpeciesAtom, userSelectCreatureAtom, worldControllerAtom } from "../../store";
import { useT } from "@/components/i18n/useLang";

interface Props {
  species: Species;
}

// Where a species comes from: the species its first creature was born from with a mutation
export default function SpeciesLineage({ species }: Props) {
  const worldController = useAtomValue(worldControllerAtom);
  const setSelectedSpecies = useSetAtom(selectedSpeciesAtom);
  const userSelectCreature = useSetAtom(userSelectCreatureAtom);
  const t = useT();
  const firstGen = useWorldValue(
    (world) => world.generations.speciesRegistry.firstGenOf(species.id) ?? species.firstGen ?? 0,
    0
  );
  const parentAlive = useWorldValue(
    (world) => species.parentId !== null
      && world.generations.currentCreatures.some((creature) => creature.isAlive && creature.speciesId === species.parentId),
    false
  );

  const selectParentSpecies = () => {
    if (!worldController || species.parentId === null) return;
    const creature = worldController.generations.currentCreatures.find(
      (other) => other.isAlive && other.speciesId === species.parentId
    );
    if (!creature) return;
    setSelectedSpecies(Species.of(creature));
    userSelectCreature(creature);
  };

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
      <span>
        {species.parentId === null
          ? t({ en: "A root species: it does not come from another one.", es: "Una especie raíz: no procede de otra.", ca: "Una espècie arrel: no prové de cap altra." })
          : <>{t({ en: "Came from species", es: "Procede de la especie", ca: "Prové de l'espècie" })} <span className="font-mono">{species.parentId}</span>.</>}
        {firstGen > 0 && " " + t({ en: "Appeared in generation {n}.", es: "Apareció en la generación {n}.", ca: "Va aparèixer a la generació {n}." }, { n: firstGen })}
      </span>
      {species.parentId !== null && (
        <Button
          onClick={selectParentSpecies}
          disabled={!parentAlive}
          title={parentAlive
            ? t({ en: "Select the species it came from", es: "Seleccionar la especie de la que procede", ca: "Selecciona l'espècie de la qual prové" })
            : t({ en: "The species it came from has no living creatures", es: "La especie de la que procede no tiene criaturas vivas", ca: "L'espècie de la qual prové no té criatures vives" })}
        >
          {t({ en: "Select parent species", es: "Seleccionar especie de origen", ca: "Selecciona l'espècie d'origen" })}
        </Button>
      )}
    </div>
  );
}
