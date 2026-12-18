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
import { useT } from "@/components/i18n/useLang";
import { Words } from "@/components/i18n/lang";

// default position and size for objects when created
const defaultX = 0;
const defaultY = 0;
const defaultWidth = 0.2;
const defaultHeight = 0.2;

type MapPainterAddObjectPreset = {
  name: Words;
  /** objects: those of the map, before adding it */
  create: (objects: WorldObject[]) => WorldObject;
};

// select input content
const addPresets: Record<string, MapPainterAddObjectPreset> = {
  rectangle: {
    name: { en: "Rectangle", es: "Rectángulo", ca: "Rectangle" },
    create: () =>
      new RectangleObject(defaultX, defaultY, defaultWidth, defaultHeight),
  },
  ellipse: {
    name: { en: "Ellipse", es: "Elipse", ca: "El·lipse" },
    create: () =>
      new EllipseObject(defaultX, defaultY, defaultWidth, defaultHeight),
  },
  rectangleReproduction: {
    name: { en: "Rectangle Reproduction", es: "Rectángulo de reproducción", ca: "Rectangle de reproducció" },
    create: () =>
      new RectangleReproductionArea(
        defaultX,
        defaultY,
        defaultWidth,
        defaultHeight
      ),
  },
  ellipseReproduction: {
    name: { en: "Ellipse Reproduction", es: "Elipse de reproducción", ca: "El·lipse de reproducció" },
    create: () =>
      new EllipseReproductionArea(
        defaultX,
        defaultY,
        defaultWidth,
        defaultHeight
      ),
  },
  rectangleRain: {
    name: { en: "Rectangle Rain", es: "Rectángulo de lluvia", ca: "Rectangle de pluja" },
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
    name: { en: "Ellipse Rain", es: "Elipse de lluvia", ca: "El·lipse de pluja" },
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
    name: { en: "Rectangle Spawn", es: "Rectángulo de nacimiento", ca: "Rectangle de naixement" },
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
    name: { en: "Rectangle Radiation", es: "Rectángulo de radiación", ca: "Rectangle de radiació" },
    create: () =>
      new RectangleRadiationArea(defaultX, defaultY, defaultWidth, defaultHeight, true, 1),
  },
  ellipseRadiation: {
    name: { en: "Ellipse Radiation", es: "Elipse de radiación", ca: "El·lipse de radiació" },
    create: () =>
      new EllipseRadiationArea(defaultX, defaultY, defaultWidth, defaultHeight, true, 1),
  },
};

export default function MapDesignerFooter() {
  const [objects, setObjects] = useAtom(mapDesignerObjectsAtom);
  const setSelectedIndex = useSetAtom(mapDesignerSelectedObjectIndexAtom);
  const t = useT();

  const handleSelect = (value: string) => {
    setObjects([...objects, addPresets[value].create(objects)]);
    setSelectedIndex(objects.length);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <SelectInput label={t({ en: "Add object", es: "Añadir objeto", ca: "Afegeix un objecte" })} onChange={handleSelect}>
          <option value="placeholder">{t({ en: "Select an object...", es: "Elige un objeto...", ca: "Tria un objecte..." })}</option>
          {Object.entries(addPresets).map(([key, { name }]) => (
            <option value={key} key={key}>
              {t(name)}
            </option>
          ))}
        </SelectInput>
      </div>

      <MapDesignerLayerProperties />
    </div>
  );
}
