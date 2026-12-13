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

// what the object does, by areaType (see WorldObject); without one it is a solid obstacle
const AREA_LABELS = ["Reproduction area", "Rain area", "Spawn area", "Radiation area"];

/** "Ellipse · Rain area" instead of the class name, which is only for saving */
function objectTypeLabel(object: WorldObject): string {
  const shape = object.name.startsWith("Ellipse") ? "Ellipse" : "Rectangle";
  const kind = object.areaType === undefined ? "Obstacle" : AREA_LABELS[object.areaType] ?? "Area";
  return `${shape} · ${kind}`;
}

export default function MapDesignerLayerProperties() {
  const [objects, setObjects] = useAtom(mapDesignerObjectsAtom);
  const [selectedObjectIndex, setSelectedObjectIndex] = useAtom(
    mapDesignerSelectedObjectIndexAtom
  );

  // the fields are fractions of the world size: say how many cells of the draft world that is
  const worldSize = useAtomValue(simulationDataAtom).worldControllerData.size;
  const cellsLabel = (name: string, fraction: number) => (
    <>
      {name} <span className="text-xs">= {Math.round(fraction * worldSize)} cells</span>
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
            <strong>Type:</strong> {objectTypeLabel(selectedObject)}
          </h4>

          <p className="text-xs">
            Fractions of the world size, from 0 (left or top edge) to 1 (right or bottom edge).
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
              label={cellsLabel("Width", selectedObject.width)}
              value={selectedObject.width}
              onChange={updateWidth}
              step={0.01}
            />
            <NumberInput
              label={cellsLabel("Height", selectedObject.height)}
              value={selectedObject.height}
              onChange={updateHeight}
              step={0.01}
            />
          </div>

          {selectedSpawnArea && (
            <div className="flex flex-col gap-1">
              <div className="w-32">
                <NumberInput
                  label="Spawn zone"
                  value={selectedSpawnArea.zone ?? 1}
                  onChange={updateZone}
                  step={1}
                  min={1}
                  integer
                />
              </div>
              <p className="text-xs">
                {sharedZone > 0
                  ? `Zone shared with ${sharedZone} other area${sharedZone > 1 ? "s" : ""}: they are one zone, split by size.`
                  : "Species of the Lab can be set to be born in this zone."}
              </p>
            </div>
          )}

          {selectedRainArea && (
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberInput
                label="Rain weight"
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
                label="Radiation (× mutation probabilities)"
                value={selectedRadiationArea.radiation}
                onChange={updateRadiation}
                step={0.25}
                min={0}
              />
            </div>
          )}

          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button onClick={handleClone} variant="grey" icon={<FaClone />}>
              Clone
            </Button>
            <Button variant="danger" onClick={handleDelete} icon={<FaTrash />}>
              Delete
            </Button>
            <Button onClick={() => handleMove(true)} variant="grey" icon={<FaArrowUp />} title="Bring to front: drawn over the other objects">
              Front
            </Button>
            <Button onClick={() => handleMove(false)} variant="grey" icon={<FaArrowDown />} title="Send to back: drawn under the other objects">
              Back
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
