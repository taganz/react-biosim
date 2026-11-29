import type Creature from "@/simulation/creature/Creature";
import type { Grid, GridPosition } from "@/simulation/world/grid/Grid";
import type WorldObject from "@/simulation/world/objects/WorldObject";
import { countsByWeight } from "./shares";

/** The spawn areas of the map (areaType 2), in drawing order. A creature's spawnZone is an index in this list */
export function spawnAreas(grid: Grid): WorldObject[] {
  return grid.objects.filter((obj) => obj.areaType === 2);
}

/**
 * How many of `total` creatures go to each area, in proportion to the cells it covers. The rounding
 * goes to the largest remainders, ties to the area furthest back. No random numbers are drawn.
 */
export function countsByArea(areas: WorldObject[], total: number): number[] {
  return countsByWeight(areas.map((area) => area.pixels.length), total);
}

/** A free cell around the centre of the area; count is how many creatures go there, and widens the search when they do not fit */
export function positionInArea(grid: Grid, area: WorldObject, count: number): GridPosition {
  const [x, y] = grid.clamp((area.x + area.width/2) * grid.size, (area.y + area.height/2) * grid.size);
  return grid.getCenteredAvailablePosition(x, y, area.width/2 * grid.size, area.height/2 * grid.size, count);
}

/**
 * The spawn zone of a creature's lineage: its spawnZone if it is still a zone of the map. Otherwise
 * (a loaded file, or the zones changed) the zone that covers its cell, or the one with the nearest centre.
 */
export function zoneOfCreature(creature: Creature, areas: WorldObject[], grid: Grid): number {
  if (creature.spawnZone !== null && creature.spawnZone < areas.length) return creature.spawnZone;
  const [cx, cy] = creature.position;
  const covering = areas.findIndex((area) => grid.cell(cx, cy).objects.includes(area));
  if (covering >= 0) return covering;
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
  return best;
}
