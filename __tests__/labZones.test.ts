import RectangleSpawnArea from "@/simulation/world/areas/spawn/RectangleSpawnArea";
import RectangleObject from "@/simulation/world/objects/RectangleObject";
import { crowdedZones, mapZones, zoneMissing } from "@/simulation/lab/labZones";
import { withZoneNumbers } from "@/simulation/generations/population/spawnZones";

describe("spawn zones in the lab", () => {
  // at size 40: 20 x 10 = 200 cells (zone 2), 10 x 10 = 100 (zone 1) and 10 x 5 = 50 (zone 2)
  const objects = () => [
    new RectangleSpawnArea(0, 0, 0.5, 0.25, true, 2),
    new RectangleObject(0.5, 0.5, 0.1, 0.1),
    new RectangleSpawnArea(0.75, 0.75, 0.25, 0.25, true, 1),
    new RectangleSpawnArea(0, 0.5, 0.25, 0.125, true, 2),
  ];

  test("mapZones lists the zones from the lowest, with the cells of all their areas", () => {
    expect(mapZones(objects(), 40)).toEqual([{ number: 1, cells: 100 }, { number: 2, cells: 250 }]);
    expect(mapZones([new RectangleObject(0, 0, 1, 1)], 40)).toEqual([]);
  });

  test("crowdedZones adds up the creatures of the species set to each zone", () => {
    const zones = mapZones(objects(), 40);
    const species = [{ zone: 1 }, { zone: 1 }, {}, { zone: 2 }, { zone: 9 }];
    expect(crowdedZones(species, [60, 50, 500, 250, 999], zones)).toEqual([{ number: 1, cells: 100, creatures: 110 }]);
    expect(crowdedZones(species, [50, 50, 500, 250, 999], zones)).toEqual([]);
  });

  test("zoneMissing tells a zone the map does not have", () => {
    const zones = mapZones(objects(), 40);
    expect(zoneMissing({ zone: 2 }, zones)).toBe(false);
    expect(zoneMissing({}, zones)).toBe(false);
    expect(zoneMissing({ zone: 3 }, zones)).toBe(true);
  });

  test("withZoneNumbers gives areas without a number the one of their drawing order, on clones", () => {
    const numbered = objects();
    expect(withZoneNumbers(numbered)).toBe(numbered);
    const old = [new RectangleSpawnArea(0, 0, 0.5, 0.5), new RectangleObject(0, 0, 0.1, 0.1), new RectangleSpawnArea(0.5, 0.5, 0.5, 0.5, true, 1)];
    const result = withZoneNumbers(old);
    expect(result).not.toBe(old);
    expect(result.map((obj) => obj.zone)).toEqual([2, undefined, 1]);
    expect(result[1]).toBe(old[1]);
    expect(result[2]).toBe(old[2]);
    expect((old[0] as RectangleSpawnArea).zone).toBeNull();
  });
});
