"use client";

import { useAtomValue, useSetAtom } from "jotai";
import Creature from "@/simulation/creature/Creature";
import { Species } from "@/simulation/creature/Species";
import Button from "@/components/global/Button";
import useWorldValue from "@/hooks/useWorldValue";
import { findLivingParent, speciesMembers } from "@/simulation/generations/creatureQueries";
import {
  selectedSpeciesAtom,
  userSelectCreatureAtom,
  worldControllerAtom,
} from "../../store";
import LogMarkButton from "../simulation/LogMarkButton";
import { useT } from "@/components/i18n/useLang";

interface Props {
  creature: Creature;
}

// Moves the selection to other creatures (same species, parent) and marks the selected one for the log
export default function CreatureToolbar({ creature }: Props) {
  const worldController = useAtomValue(worldControllerAtom);
  const setSelectedCreature = useSetAtom(userSelectCreatureAtom);
  const setSelectedSpecies = useSetAtom(selectedSpeciesAtom);
  const t = useT();

  // "index,count": a string, so the snapshot is a primitive
  const position = useWorldValue((world) => {
    const members = speciesMembers(world.generations, creature);
    return `${members.indexOf(creature)},${members.length}`;
  }, "-1,0");
  const [index, count] = position.split(",").map(Number);
  const hasParent = useWorldValue((world) => findLivingParent(world.generations, creature) !== undefined, false);

  // the creature itself is skipped when it is still in the list
  const others = index >= 0 ? count - 1 : count;

  const selectSibling = (direction: 1 | -1) => {
    if (!worldController) return;
    const members = speciesMembers(worldController.generations, creature);
    if (members.length === 0) return;
    const current = members.indexOf(creature);
    const next =
      current < 0
        ? direction === 1 ? 0 : members.length - 1
        : (current + direction + members.length) % members.length;
    // same species, so the selected species does not change
    setSelectedCreature(members[next]);
  };

  const selectParent = () => {
    if (!worldController) return;
    const parent = findLivingParent(worldController.generations, creature);
    if (!parent) return;
    // a mutation may have made the child a new species
    setSelectedCreature(parent);
    setSelectedSpecies(Species.of(parent));
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          onClick={() => selectSibling(-1)}
          disabled={others === 0}
          aria-label={t({ en: "Previous creature of this species", es: "Criatura anterior de esta especie", ca: "Criatura anterior d'aquesta espècie" })}
          title={t({ en: "Previous creature of this species", es: "Criatura anterior de esta especie", ca: "Criatura anterior d'aquesta espècie" })}
        >
          ◀
        </Button>
        <span className="text-sm tabular-nums">
          {index >= 0
            ? t({ en: "{n} of {count} in its species", es: "{n} de {count} en su especie", ca: "{n} de {count} a la seva espècie" }, { n: index + 1, count })
            : t({ en: "{count} alive in its species", es: "{count} vivas en su especie", ca: "{count} vives a la seva espècie" }, { count })}
        </span>
        <Button
          onClick={() => selectSibling(1)}
          disabled={others === 0}
          aria-label={t({ en: "Next creature of this species", es: "Criatura siguiente de esta especie", ca: "Criatura següent d'aquesta espècie" })}
          title={t({ en: "Next creature of this species", es: "Criatura siguiente de esta especie", ca: "Criatura següent d'aquesta espècie" })}
        >
          ▶
        </Button>
        <Button
          onClick={selectParent}
          disabled={!hasParent}
          title={hasParent
            ? t({ en: "Select the parent of this creature", es: "Seleccionar el progenitor de esta criatura", ca: "Selecciona el progenitor d'aquesta criatura" })
            : t({ en: "The parent is not alive", es: "El progenitor no está vivo", ca: "El progenitor no és viu" })}
        >
          {t({ en: "Select parent", es: "Seleccionar progenitor", ca: "Selecciona el progenitor" })}
        </Button>
        <LogMarkButton kind="creature" creature={creature} />
      </div>
    </div>
  );
}
