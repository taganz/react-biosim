"use client";

import NumberInput from "@/components/global/inputs/NumberInput";
import { useAtom, useAtomValue } from "jotai";
import {
  mapDesignerObjectsAtom,
  mapDesignerSelectedObjectIndexAtom,
} from "../../../store/mapDesignerAtoms";
import { simulationDataAtom } from "../../../store";
import Button from "@/components/global/Button";
import { useCallback, useEffect } from "react";
import { RainArea } from "@/simulation/world/areas/rain/RainArea";
import { RadiationArea } from "@/simulation/world/areas/radiation/RadiationArea";
import WorldObject from "@/simulation/world/objects/WorldObject";
import { isZoneNumber } from "@/simulation/generations/population/spawnZones";
import { FaArrowDown, FaArrowUp, FaClone, FaTrash } from "react-icons/fa";
import { Translate, useT } from "@/components/i18n/useLang";
import { OBJECT_KIND_TEXT } from "@/components/i18n/engineText";

/** "Ellipse · Rain area" instead of the class name, which is only for saving */
function objectTypeLabel(object: WorldObject, t: Translate): string {
  const shape = object.name.startsWith("Ellipse")
    ? t({ en: "Ellipse", es: "Elipse", ca: "El·lipse" })
    : t({ en: "Rectangle", es: "Rectángulo", ca: "Rectangle" });
  // what the object does, by areaType (see WorldObject); without one it is a solid obstacle
  const kind = OBJECT_KIND_TEXT[object.areaType === undefined ? "obstacle" : String(object.areaType)];
  return `${shape} · ${kind ? t(kind) : t({ en: "Area", es: "Área", ca: "Àrea" })}`;
}

export default function MapDesignerLayerProperties() {
  const [objects, setObjects] = useAtom(mapDesignerObjectsAtom);
  const [selectedObjectIndex, setSelectedObjectIndex] = useAtom(
    mapDesignerSelectedObjectIndexAtom
  );

  // the fields are fractions of the world size: say how many cells of the draft world that is
  const worldSize = useAtomValue(simulationDataAtom).worldControllerData.size;
  const t = useT();
  const cellsLabel = (name: string, fraction: number) => (
    <>
      {name} <span className="text-xs">= {Math.round(fraction * worldSize)} {t({ en: "cells", es: "celdas", ca: "cel·les" })}</span>
    </>
  );

  const selectedObject =
    selectedObjectIndex !== undefined
      ? objects[selectedObjectIndex]
      : undefined;

  const selectedRainArea =
    selectedObject && "rain" in selectedObject
      ? (selectedObject as RainArea)
      : undefined;

  // the objects of the editor have their zone number (mapDesignerObjectsAtom)
  const selectedSpawnArea = selectedObject?.areaType === 2 ? selectedObject : undefined;
  const sharedZone = selectedSpawnArea
    ? objects.filter((obj) => obj !== selectedSpawnArea && obj.areaType === 2 && obj.zone === selectedSpawnArea.zone).length
    : 0;

  const selectedRadiationArea =
    selectedObject && "radiation" in selectedObject
      ? (selectedObject as RadiationArea)
      : undefined;

  // the objects are atom state: change a clone of the selected one
  const update = (change: (obj: WorldObject) => void) => {
    setObjects(
      objects.map((obj, index) => {
        const copy = obj.clone();
        if (index === selectedObjectIndex) change(copy);
        return copy;
      })
    );
  };

  const updateX = (value: number) => {
    if (selectedObject && !isNaN(value)) {
      update((obj) => (obj.x = value));
    }
  };

  const updateY = (value: number) => {
    if (selectedObject && !isNaN(value)) {
      update((obj) => (obj.y = value));
    }
  };

  const updateWidth = (value: number) => {
    if (selectedObject && !isNaN(value)) {
      update((obj) => (obj.width = value));
    }
  };

  const updateHeight = (value: number) => {
    if (selectedObject && !isNaN(value)) {
      update((obj) => (obj.height = value));
    }
  };

  const updateZone = (value: number) => {
    if (selectedSpawnArea && isZoneNumber(Math.round(value))) {
      update((obj) => (obj.zone = Math.round(value)));
    }
  };

  const updateRain = (value: number) => {
    if (selectedRainArea && !isNaN(value)) {
      update((obj) => ((obj as RainArea).rain = Math.max(0, value)));
    }
  };

  const updateRadiation = (value: number) => {
    if (selectedRadiationArea && !isNaN(value)) {
      update((obj) => ((obj as RadiationArea).radiation = Math.max(0, value)));
    }
  };

  const handleDelete = useCallback(() => {
    setSelectedObjectIndex(undefined);
    setObjects(objects.filter((_, index) => index !== selectedObjectIndex));
  }, [objects, selectedObjectIndex, setObjects, setSelectedObjectIndex]);

  const handleClone = () => {
    if (selectedObjectIndex !== undefined && selectedObject) {
      const newObjects = [...objects];
      newObjects.splice(selectedObjectIndex, 0, selectedObject.clone());
      setObjects(newObjects);
      setSelectedObjectIndex(selectedObjectIndex + 1);
    }
  };

  // Objects later in the list are drawn on top
  const handleMove = (toFront: boolean) => {
    if (selectedObjectIndex !== undefined && selectedObject) {
      const newObjects = objects.filter((_, index) => index !== selectedObjectIndex);
      if (toFront) newObjects.push(selectedObject);
      else newObjects.unshift(selectedObject);
      setObjects(newObjects);
      setSelectedObjectIndex(toFront ? newObjects.length - 1 : 0);
    }
  };

  const deleteHandler = useCallback(
    ({ key }: KeyboardEvent) => {
      if (key === "Delete") {
        handleDelete();
      }
    },
    [handleDelete]
  );

  useEffect(() => {
    window.addEventListener("keyup", deleteHandler);
    return () => {
      window.removeEventListener("keyup", deleteHandler);
    };
  }, [deleteHandler]);

  return (
    <div>
      {selectedObject && (
        <>
          <h4>
            <strong>{t({ en: "Type:", es: "Tipo:", ca: "Tipus:" })}</strong> {objectTypeLabel(selectedObject, t)}
          </h4>

          <p className="text-xs">
{t({ en: "Fractions of the world size, from 0 (left or top edge) to 1 (right or bottom edge).", es: "Fracciones del tamaño del mundo, de 0 (borde izquierdo o superior) a 1 (borde derecho o inferior).", ca: "Fraccions de la mida del món, de 0 (vora esquerra o superior) a 1 (vora dreta o inferior)." })}
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <NumberInput
              label={cellsLabel("X", selectedObject.x)}
              value={selectedObject.x}
              onChange={updateX}
              step={0.01}
            />
            <NumberInput
              label={cellsLabel("Y", selectedObject.y)}
              value={selectedObject.y}
              onChange={updateY}
              step={0.01}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <NumberInput
              label={cellsLabel(t({ en: "Width", es: "Ancho", ca: "Amplada" }), selectedObject.width)}
              value={selectedObject.width}
              onChange={updateWidth}
              step={0.01}
            />
            <NumberInput
              label={cellsLabel(t({ en: "Height", es: "Alto", ca: "Alçada" }), selectedObject.height)}
              value={selectedObject.height}
              onChange={updateHeight}
              step={0.01}
            />
          </div>

          {selectedSpawnArea && (
            <div className="flex flex-col gap-1">
              <div className="w-32">
                <NumberInput
                  label={t({ en: "Spawn zone", es: "Zona de nacimiento", ca: "Zona de naixement" })}
                  value={selectedSpawnArea.zone ?? 1}
                  onChange={updateZone}
                  step={1}
                  min={1}
                  integer
                />
              </div>
              <p className="text-xs">
                {sharedZone > 0
                  ? (sharedZone > 1
                    ? t({ en: "Zone shared with {n} other areas: they are one zone, split by size.", es: "Zona compartida con otras {n} áreas: son una sola zona, repartida según su tamaño.", ca: "Zona compartida amb {n} àrees més: són una sola zona, repartida segons la mida." }, { n: sharedZone })
                    : t({ en: "Zone shared with 1 other area: they are one zone, split by size.", es: "Zona compartida con otra área: son una sola zona, repartida según su tamaño.", ca: "Zona compartida amb una altra àrea: són una sola zona, repartida segons la mida." }))
                  : t({ en: "Species of the Lab can be set to be born in this zone.", es: "Las especies del laboratorio pueden configurarse para nacer en esta zona.", ca: "Les espècies del laboratori es poden configurar per néixer en aquesta zona." })}
              </p>
            </div>
          )}

          {selectedRainArea && (
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberInput
                label={t({ en: "Rain weight", es: "Peso de la lluvia", ca: "Pes de la pluja" })}
                value={selectedRainArea.rain}
                onChange={updateRain}
                step={0.25}
                min={0}
              />
            </div>
          )}

          {selectedRadiationArea && (
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberInput
                label={t({ en: "Radiation (× mutation probabilities)", es: "Radiación (× probabilidades de mutación)", ca: "Radiació (× probabilitats de mutació)" })}
                value={selectedRadiationArea.radiation}
                onChange={updateRadiation}
                step={0.25}
                min={0}
              />
            </div>
          )}

          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button onClick={handleClone} variant="grey" icon={<FaClone />}>
              {t({ en: "Clone", es: "Duplicar", ca: "Duplica" })}
            </Button>
            <Button variant="danger" onClick={handleDelete} icon={<FaTrash />}>
              {t({ en: "Delete", es: "Eliminar", ca: "Elimina" })}
            </Button>
            <Button onClick={() => handleMove(true)} variant="grey" icon={<FaArrowUp />} title={t({ en: "Bring to front: drawn over the other objects", es: "Traer al frente: se dibuja sobre los demás objetos", ca: "Porta al davant: es dibuixa sobre els altres objectes" })}>
              {t({ en: "Front", es: "Delante", ca: "Davant" })}
            </Button>
            <Button onClick={() => handleMove(false)} variant="grey" icon={<FaArrowDown />} title={t({ en: "Send to back: drawn under the other objects", es: "Enviar al fondo: se dibuja bajo los demás objetos", ca: "Envia al fons: es dibuixa sota els altres objectes" })}>
              {t({ en: "Back", es: "Detrás", ca: "Darrere" })}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
