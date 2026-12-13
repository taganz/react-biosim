import type WorldObject from "@/simulation/world/objects/WorldObject";
import { spawnZoneNumbers, speciesZone } from "@/simulation/generations/population/spawnZones";

/*
The spawn zones as the Lab shows them: the zone numbers of the map of the Scenario draft, with the
cells each one covers, and the zones that get more creatures of the species set to them than they have cells.
*/

export type ZoneInfo = { number: number; cells: number };

/** The zones of a map, from the lowest number, with the cells of their areas at this world size */
export function mapZones(objects: readonly WorldObject[], worldSize: number): ZoneInfo[] {
  const areas = objects.filter((obj) => obj.areaType === 2);
  const numbers = spawnZoneNumbers(areas);
  const cells = new Map<number, number>();
  areas.forEach((area, index) => {
    // the draft's objects may not have their pixels for this size: count them on a clone
    const copy = area.clone();
    copy.computePixels(worldSize);
    cells.set(numbers[index], (cells.get(numbers[index]) ?? 0) + copy.pixels.length);
  });
  return [...cells.entries()].sort((a, b) => a[0] - b[0]).map(([number, count]) => ({ number, cells: count }));
}

/**
 * The zones that get more creatures than they have cells from the species set to them. creatures[i]
 * is how many creatures species i puts in its zone (in generation 1, or in every generation).
 */
export function crowdedZones(
  species: readonly { zone?: unknown }[], creatures: readonly number[], zones: readonly ZoneInfo[]
): (ZoneInfo & { creatures: number })[] {
  return zones
    .map((zone) => ({
      ...zone,
      creatures: species.reduce((sum, entry, index) => sum + (speciesZone(entry) === zone.number ? creatures[index] ?? 0 : 0), 0),
    }))
    .filter((zone) => zone.creatures > zone.cells);
}

/** Whether the species has a zone the map does not have */
export function zoneMissing(species: { zone?: unknown }, zones: readonly ZoneInfo[]): boolean {
  const zone = speciesZone(species);
  return zone !== null && !zones.some((item) => item.number === zone);
}
