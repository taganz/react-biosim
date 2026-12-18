"use client";

import { useAtomValue, useSetAtom } from "jotai";
import { worldControllerAtom, selectedCreatureAtom, selectedSpeciesAtom, selectedCellAtom } from "../../store";
import useWorldValue from "@/hooks/useWorldValue";
import { GridPosition } from "@/simulation/world/grid/Grid";
import WorldObject from "@/simulation/world/objects/WorldObject";
import { Species } from "@/simulation/creature/Species";
import type Creature from "@/simulation/creature/Creature";
import { Group, Field, Meter } from "./InfoFields";
import { Translate, useT } from "@/components/i18n/useLang";
import { OBJECT_KIND_TEXT } from "@/components/i18n/engineText";

interface Props {
  position: GridPosition;
}

function objectLabel(obj: WorldObject, t: Translate): string {
  const kind = OBJECT_KIND_TEXT[obj.areaType === undefined ? "obstacle" : String(obj.areaType)];
  return kind ? t(kind).toLowerCase() : t({ en: "area {n}", es: "área {n}", ca: "àrea {n}" }, { n: String(obj.areaType) });
}

// The water and map objects of a cell clicked on the world, read again on every step
export default function SelectedCellInfo({ position }: Props) {
  const worldController = useAtomValue(worldControllerAtom);
  const setSelectedCreature = useSetAtom(selectedCreatureAtom);
  const setSelectedSpecies = useSetAtom(selectedSpeciesAtom);
  const setSelectedCell = useSetAtom(selectedCellAtom);
  const t = useT();
  // these subscriptions only make the component re-render as the simulation advances
  useWorldValue((world) => world.currentStep, 0);
  useWorldValue((world) => world.currentGen, 0);

  const [x, y] = position;
  const grid = worldController?.grid;
  // a restart with a smaller world can leave the position outside
  if (!grid || !grid.isTileInsideWorld(x, y)) {
    return <p className="text-sm">{t({ en: "This cell is not in the world anymore.", es: "Esta celda ya no está en el mundo.", ca: "Aquesta cel·la ja no és al món." })}</p>;
  }
  const cell = grid.cell(x, y);
  // a cell can hold a plant and an animal
  const creatures = [cell.plant, cell.animal].filter((creature) => creature !== null);

  const selectCreature = (creature: Creature) => {
    setSelectedCreature(creature);
    setSelectedSpecies(Species.of(creature));
    setSelectedCell(null);
  };

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] gap-4">
      <Group title={t({ en: "Cell", es: "Celda", ca: "Cel·la" })}>
        <Field label={t({ en: "Position", es: "Posición", ca: "Posició" })}>({x}, {y})</Field>
        <Field label={t({ en: "Contents", es: "Contenido", ca: "Contingut" })}>
          {creatures.length > 0 ? creatures.map((creature, i) => (
            <span key={creature.id}>
              {i > 0 && ", "}
              <button className="underline hover:bg-grey-mid" onClick={() => selectCreature(creature)}>
                {creature.inAnimalSlot ? "animal" : t({ en: "plant", es: "planta", ca: "planta" })} #{creature.id}
              </button>
            </span>
          )) : cell.isSolid ? t({ en: "obstacle", es: "obstáculo", ca: "obstacle" }) : t({ en: "empty", es: "vacía", ca: "buida" })}
        </Field>
        <Field label={t({ en: "Map objects", es: "Objetos del mapa", ca: "Objectes del mapa" })}>
          {cell.objects.length > 0 ? cell.objects.map((obj) => objectLabel(obj, t)).join(", ") : t({ en: "none", es: "ninguno", ca: "cap" })}
        </Field>
        <Field label={t({ en: "Water", es: "Agua", ca: "Aigua" })}>
          <Meter
            value={cell.water}
            max={cell.waterCapacity}
            text={`${cell.water.toFixed(2)} / ${cell.waterCapacity.toFixed(2)}`}
          />
        </Field>
        <Field label={t({ en: "Radiation", es: "Radiación", ca: "Radiació" })}>
          {grid.radiation.at(x, y).toFixed(2)} ({t({ en: "normal", es: "normal", ca: "normal" })} {grid.radiation.base[y * grid.size + x].toFixed(2)})
        </Field>
      </Group>
    </div>
  );
}
