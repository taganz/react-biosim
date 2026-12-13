import RectangleReproductionArea from "@/simulation/world/areas/reproduction/RectangleReproductionArea";
import EllipseObject from "../../world/objects/EllipseObject";
import RectangleObject from "../../world/objects/RectangleObject";
import { DataFormatter } from "./DataFormatter";
import EllipseReproductionArea from "@/simulation/world/areas/reproduction/EllipseReproductionArea";
import RectangleRainArea from "@/simulation/world/areas/rain/RectangleRainArea";
import EllipseRainArea from "@/simulation/world/areas/rain/EllipseRainArea";
import RectangleRadiationArea from "@/simulation/world/areas/radiation/RectangleRadiationArea";
import EllipseRadiationArea from "@/simulation/world/areas/radiation/EllipseRadiationArea";
import RectangleSpawnArea from "@/simulation/world/areas/spawn/RectangleSpawnArea";
import { isZoneNumber } from "@/simulation/generations/population/spawnZones";
import SavedWorldObject from "../data/SavedWorldObject"
import WorldObject from "@/simulation/world/objects/WorldObject"

const objectFormatters: {
  [key: string]: DataFormatter<any, { [key: string]: any }>;
} = {
  RectangleObject: {
    serialize({ x, y, width, height, relative, color }: RectangleObject) {
      return { x, y, width, height, relative, color };
    },
    deserialize(data): RectangleObject {
      return new RectangleObject(
        data.x,
        data.y,
        data.width,
        data.height,
        data.relative,
        data.color
      );
    },
  },

  EllipseObject: {
    serialize({
      x,
      y,
      width,
      height,
      relative,
      drawIndividualPixels,
      color,
    }: EllipseObject) {
      return {
        x,
        y,
        width,
        height,
        relative,
        individualPixels: drawIndividualPixels,
        color,
      };
    },
    deserialize(data): EllipseObject {
      return new EllipseObject(
        data.x,
        data.y,
        data.width,
        data.height,
        data.relative,
        data.individualPixels,
        data.color
      );
    },
  },

  RectangleReproductionArea: {
    serialize({ x, y, width, height, relative }: RectangleReproductionArea) {
      return { x, y, width, height, relative };
    },
    deserialize(data): RectangleReproductionArea {
      return new RectangleReproductionArea(
        data.x,
        data.y,
        data.width,
        data.height,
        data.relative
      );
    },
  },

  EllipseReproductionArea: {
    serialize({ x, y, width, height, relative }: EllipseReproductionArea) {
      return { x, y, width, height, relative };
    },
    deserialize(data): EllipseReproductionArea {
      return new EllipseReproductionArea(
        data.x,
        data.y,
        data.width,
        data.height,
        data.relative
      );
    },
  },

  RectangleRainArea: {
    serialize({ x, y, width, height, relative, rain }: RectangleRainArea) {
      return { x, y, width, height, relative, rain };
    },
    deserialize(data): RectangleRainArea {
      return new RectangleRainArea(data.x, data.y, data.width, data.height, data.relative, data.rain);
    },
  },

  EllipseRainArea: {
    serialize({ x, y, width, height, relative, rain }: EllipseRainArea) {
      return { x, y, width, height, relative, rain };
    },
    deserialize(data): EllipseRainArea {
      return new EllipseRainArea(data.x, data.y, data.width, data.height, data.relative, data.rain);
    },
  },

  RectangleRadiationArea: {
    serialize({ x, y, width, height, relative, radiation }: RectangleRadiationArea) {
      return { x, y, width, height, relative, radiation };
    },
    deserialize(data): RectangleRadiationArea {
      return new RectangleRadiationArea(data.x, data.y, data.width, data.height, data.relative, data.radiation);
    },
  },

  EllipseRadiationArea: {
    serialize({ x, y, width, height, relative, radiation }: EllipseRadiationArea) {
      return { x, y, width, height, relative, radiation };
    },
    deserialize(data): EllipseRadiationArea {
      return new EllipseRadiationArea(data.x, data.y, data.width, data.height, data.relative, data.radiation);
    },
  },

  // older files: the health areas became rain areas, and their health value the rain weight
  RectangleHealthArea: {
    serialize({ x, y, width, height, relative, rain }: RectangleRainArea) {
      return { x, y, width, height, relative, rain };
    },
    deserialize(data): RectangleRainArea {
      return new RectangleRainArea(data.x, data.y, data.width, data.height, data.relative, data.health);
    },
  },

  EllipseHealthArea: {
    serialize({ x, y, width, height, relative, rain }: EllipseRainArea) {
      return { x, y, width, height, relative, rain };
    },
    deserialize(data): EllipseRainArea {
      return new EllipseRainArea(data.x, data.y, data.width, data.height, data.relative, data.health);
    },
  },

  RectangleSpawnArea: {
    serialize({ x, y, width, height, relative, zone }: RectangleSpawnArea) {
      return { x, y, width, height, relative, ...(zone !== null ? { zone } : {}) };
    },
    deserialize(data): RectangleSpawnArea {
      // files saved before the zone number have none: it is given by drawing order
      return new RectangleSpawnArea(
        data.x,
        data.y,
        data.width,
        data.height,
        data.relative,
        isZoneNumber(data.zone) ? data.zone : null
      );
    },
  },

};

//export default objectFormatters;




export function serializeObjects(objects: WorldObject[]) : SavedWorldObject[]{
  const serializedObjects: SavedWorldObject[] = [];

  for (let objectIndex = 0; objectIndex < objects.length; objectIndex++) {
    const obj = objects[objectIndex];

    // Find the formatter
    const className: string = obj.name;
    const formatter = objectFormatters[className];
    if (formatter) {
      // If the formatter was found, serialize the object
      const data = formatter.serialize(obj);
      // Save it
      const item: SavedWorldObject = {
        data,
        type: className,
      };
      serializedObjects.push(item);
    } else {
      console.warn("serializeObjects formatter not found!!")
    }
  }

  return serializedObjects;
}

export function deserializeObjects(objects: SavedWorldObject[]) : WorldObject[] {
  // Clear worldController objects
  const deserializedObjects: WorldObject[] = [];

  // Load objects
  objects.forEach((savedObject) => {
    const formatter = objectFormatters[savedObject.type];

    if (formatter) {
      const worldObject: WorldObject = formatter.deserialize(savedObject.data);
      deserializedObjects.push(worldObject);
    } else {
      console.warn("deserializeObjects formatter not found!!")
    }
  });

  return deserializedObjects;
}
