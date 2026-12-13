import SelectInput from "@/components/global/inputs/SelectInput";
import MapDesignerLayerProperties from "./MapDesignerLayerProperties";
import WorldObject from "@/simulation/world/objects/WorldObject";
import RectangleObject from "@/simulation/world/objects/RectangleObject";
import { useAtom, useSetAtom } from "jotai";
import {
  mapDesignerObjectsAtom,
  mapDesignerSelectedObjectIndexAtom,
} from "../../../store/mapDesignerAtoms";
import EllipseObject from "@/simulation/world/objects/EllipseObject";
import RectangleReproductionArea from "@/simulation/world/areas/reproduction/RectangleReproductionArea";
import EllipseReproductionArea from "@/simulation/world/areas/reproduction/EllipseReproductionArea";
import RectangleRainArea from "@/simulation/world/areas/rain/RectangleRainArea";
import EllipseRainArea from "@/simulation/world/areas/rain/EllipseRainArea";
import RectangleRadiationArea from "@/simulation/world/areas/radiation/RectangleRadiationArea";
import EllipseRadiationArea from "@/simulation/world/areas/radiation/EllipseRadiationArea";
import RectangleSpawnArea from "@/simulation/world/areas/spawn/RectangleSpawnArea";  // RD
import { nextZoneNumber } from "@/simulation/generations/population/spawnZones";

// default position and size for objects when created
const defaultX = 0;
const defaultY = 0;
const defaultWidth = 0.2;
const defaultHeight = 0.2;

type MapPainterAddObjectPreset = {
  name: string;
  /** objects: those of the map, before adding it */
  create: (objects: WorldObject[]) => WorldObject;
};

// select input content
const addPresets: Record<string, MapPainterAddObjectPreset> = {
  rectangle: {
    name: "Rectangle",
    create: () =>
      new RectangleObject(defaultX, defaultY, defaultWidth, defaultHeight),
  },
  ellipse: {
    name: "Ellipse",
    create: () =>
      new EllipseObject(defaultX, defaultY, defaultWidth, defaultHeight),
  },
  rectangleReproduction: {
    name: "Rectangle Reproduction",
    create: () =>
      new RectangleReproductionArea(
        defaultX,
        defaultY,
        defaultWidth,
        defaultHeight
      ),
  },
  ellipseReproduction: {
    name: "Ellipse Reproduction",
    create: () =>
      new EllipseReproductionArea(
        defaultX,
        defaultY,
        defaultWidth,
        defaultHeight
      ),
  },
  rectangleRain: {
    name: "Rectangle Rain",
    create: () =>
      new RectangleRainArea(
        defaultX,
        defaultY,
        defaultWidth,
        defaultHeight,
        true,
        1
      ),
  },
  ellipseRain: {
    name: "Ellipse Rain",
    create: () =>
      new EllipseRainArea(
        defaultX,
        defaultY,
        defaultWidth,
        defaultHeight,
        true,
        1
      ),
  },
  rectangleSpawn: {
    name: "Rectangle Spawn",
    // a new zone: the lowest number no spawn area uses
    create: (objects) =>
      new RectangleSpawnArea(
        defaultX,
        defaultY,
        defaultWidth,
        defaultHeight,
        true,
        nextZoneNumber(objects.filter((obj) => obj.areaType === 2))
      ),
  },
  rectangleRadiation: {
    name: "Rectangle Radiation",
    create: () =>
      new RectangleRadiationArea(defaultX, defaultY, defaultWidth, defaultHeight, true, 1),
  },
  ellipseRadiation: {
    name: "Ellipse Radiation",
    create: () =>
      new EllipseRadiationArea(defaultX, defaultY, defaultWidth, defaultHeight, true, 1),
  },
};

export default function MapDesignerFooter() {
  const [objects, setObjects] = useAtom(mapDesignerObjectsAtom);
  const setSelectedIndex = useSetAtom(mapDesignerSelectedObjectIndexAtom);

  const handleSelect = (value: string) => {
    setObjects([...objects, addPresets[value].create(objects)]);
    setSelectedIndex(objects.length);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <SelectInput label="Add object" onChange={handleSelect}>
          <option value="placeholder">Select an object...</option>
          {Object.entries(addPresets).map(([key, { name }]) => (
            <option value={key} key={key}>
              {name}
            </option>
          ))}
        </SelectInput>
      </div>

      <MapDesignerLayerProperties />
    </div>
  );
}
