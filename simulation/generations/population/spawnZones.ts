import type Creature from "@/simulation/creature/Creature";
import type { Grid, GridPosition } from "@/simulation/world/grid/Grid";
import type WorldObject from "@/simulation/world/objects/WorldObject";
import { countsByWeight } from "./shares";

/*
Spawn zones. Every spawn area of the map (areaType 2) has a zone number, 1 or more; areas with the same
number are one zone. An area without a number (files saved before it) takes the lowest number not used
yet, in drawing order, so a map of areas without numbers has zones 1, 2, 3… in drawing order.
A creature's spawnZone is the number of the zone of its lineage.
*/

/** whether a value is a valid zone number: an integer of at least 1 */
export const isZoneNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1;

/** The spawn areas of the map, in drawing order */
export function spawnAreas(grid: Grid): WorldObject[] {
  return grid.objects.filter((obj) => obj.areaType === 2);
}

/** The zone number of each area: its own, or the lowest one not used yet, in drawing order */
export function spawnZoneNumbers(areas: readonly Pick<WorldObject, "zone">[]): number[] {
  const used = new Set(areas.map((area) => area.zone).filter(isZoneNumber));
  let next = 1;
  return areas.map((area) => {
    if (isZoneNumber(area.zone)) return area.zone;
    while (used.has(next)) next++;
    used.add(next);
    return next;
  });
}

/** The lowest zone number no area uses, for a new area */
export function nextZoneNumber(areas: readonly Pick<WorldObject, "zone">[]): number {
  const used = new Set(spawnZoneNumbers(areas));
  let next = 1;
  while (used.has(next)) next++;
  return next;
}

/** The zone numbers of a map, without repetitions, from the lowest */
export function zoneNumbersOf(areas: readonly Pick<WorldObject, "zone">[]): number[] {
  return [...new Set(spawnZoneNumbers(areas))].sort((a, b) => a - b);
}

/**
 * How many of `total` creatures go to each area, in proportion to the cells it covers. The rounding
 * goes to the largest remainders, ties to the area furthest back. No random numbers are drawn.
 */
export function countsByArea(areas: readonly Pick<WorldObject, "pixels">[], total: number): number[] {
  return countsByWeight(areas.map((area) => area.pixels.length), total);
}

/** A free cell around the centre of the area; count is how many creatures go there, and widens the search when they do not fit */
export function positionInArea(grid: Grid, area: WorldObject, count: number): GridPosition {
  const [x, y] = grid.clamp((area.x + area.width/2) * grid.size, (area.y + area.height/2) * grid.size);
  return grid.getCenteredAvailablePosition(x, y, area.width/2 * grid.size, area.height/2 * grid.size, count);
}

/** Where each creature goes: the index of its area in the spawn areas, and the number of its zone */
export type PlacementPlan = {
  /** for each creature, in order */
  area: number[];
  zone: number[];
  /** how many creatures go to each area */
  counts: number[];
};

/**
 * Where each of a list of creatures goes. targets[i] is the zone number of creature i, or null for any
 * zone (as is a number the map does not have). The creatures of a zone are split among its areas in
 * proportion to their size, and those of any zone among all the areas. In each group the areas are
 * filled in drawing order, in the order of the creatures. No random numbers are drawn.
 */
export function planPlacement(areas: readonly Pick<WorldObject, "pixels" | "zone">[], targets: readonly (number | null)[]): PlacementPlan {
  const numbers = spawnZoneNumbers(areas);
  const zoneSet = new Set(numbers);
  const area = targets.map(() => -1);
  const counts = areas.map(() => 0);
  // the groups: any zone (key null) and each zone with creatures, each with the indices of its creatures
  const groups = new Map<number | null, number[]>();
  targets.forEach((target, index) => {
    const key = target !== null && zoneSet.has(target) ? target : null;
    const group = groups.get(key);
    if (group) group.push(index);
    else groups.set(key, [index]);
  });
  for (const [key, members] of groups) {
    const groupAreas = areas.map((_, index) => index).filter((index) => key === null || numbers[index] === key);
    const groupCounts = countsByArea(groupAreas.map((index) => areas[index]), members.length);
    let at = 0;
    groupAreas.forEach((areaIndex, i) => {
      for (let n = 0; n < groupCounts[i]; n++) area[members[at++]] = areaIndex;
      counts[areaIndex] += groupCounts[i];
    });
  }
  return { area, zone: area.map((index) => numbers[index]), counts };
}

/** A valid zone number of a species of the scenario, or null for any zone */
export const speciesZone = (species: { zone?: unknown }): number | null =>
  isZoneNumber(species.zone) ? species.zone : null;

/**
 * The spawn zone of a creature's lineage: its spawnZone if the map still has that zone. Otherwise
 * (a loaded file, or the zones changed) the zone of the area that covers its cell, or of the one with the nearest centre.
 */
export function zoneOfCreature(creature: Creature, areas: WorldObject[], grid: Grid): number {
  const numbers = spawnZoneNumbers(areas);
  if (creature.spawnZone !== null && numbers.includes(creature.spawnZone)) return creature.spawnZone;
  const [cx, cy] = creature.position;
  const covering = areas.findIndex((area) => grid.cell(cx, cy).objects.includes(area));
  if (covering >= 0) return numbers[covering];
  let best = 0;
  let bestDistance = Infinity;
  areas.forEach((area, index) => {
    const dx = (area.x + area.width/2) * grid.size - cx;
    const dy = (area.y + area.height/2) * grid.size - cy;
    const distance = dx*dx + dy*dy;
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return numbers[best];
}

/**
 * The objects with a zone number on every spawn area: an area without one gets the number it takes by
 * drawing order, on a clone. The same array when every spawn area has a number. The map editor works
 * on these, so reordering or deleting areas of an old file does not renumber the others.
 */
export function withZoneNumbers(objects: WorldObject[]): WorldObject[] {
  const areas = objects.filter((obj) => obj.areaType === 2);
  if (areas.every((area) => isZoneNumber(area.zone))) return objects;
  const numbers = spawnZoneNumbers(areas);
  let next = 0;
  return objects.map((obj) => {
    if (obj.areaType !== 2) return obj;
    const number = numbers[next++];
    if (isZoneNumber(obj.zone)) return obj;
    const copy = obj.clone();
    copy.zone = number;
    return copy;
  });
}

/**
 * Writes the zone number in the middle of each spawn area, over what is drawn. The areas are drawn as
 * fractions of the canvas, as WorldObject.draw() does.
 */
export function drawZoneNumbers(context: CanvasRenderingContext2D, objects: readonly WorldObject[]): void {
  const areas = objects.filter((obj) => obj.areaType === 2);
  if (areas.length === 0) return;
  const numbers = spawnZoneNumbers(areas);
  const { width, height } = context.canvas;
  context.save();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  areas.forEach((area, index) => {
    const w = area.width * width;
    const h = area.height * height;
    const size = Math.round(Math.max(9, Math.min(24, Math.min(w, h) * 0.6)));
    context.font = `bold ${size}px sans-serif`;
    context.lineWidth = Math.max(2, size / 6);
    context.strokeStyle = "rgba(255, 255, 255, 0.85)";
    context.fillStyle = "rgba(0, 0, 0, 0.75)";
    const x = (area.x + area.width / 2) * width;
    const y = (area.y + area.height / 2) * height;
    const text = String(numbers[index]);
    context.strokeText(text, x, y);
    context.fillText(text, x, y);
  });
  context.restore();
}
