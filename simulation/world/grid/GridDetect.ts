import { GridPosition } from "./Grid";
import { Grid } from "./Grid";
import { Genus } from "@/simulation/creature/CreatureGenus";
import type Creature from "@/simulation/creature/Creature";


export interface DetectedCreature {
    position: GridPosition;
    distance: number;
    genus: Genus;
}

// an aproximate distance function that counts "chess king steps"
export function gridDistance(a: GridPosition, b:GridPosition): number {
    if (a[0]==b[0] && a[1]==b[1]) return 0;
    const dx = Math.abs(b[0] - a[0]);
    const dy = Math.abs(b[1] - a[1]);
    return Math.max(dx, dy);
}


/*
function gridDistance(a: GridPosition, b: GridPosition): number {
    // Calculating Euclidean distance for positions a and b
    return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
}
*/

// whether the straight line from (x0, y0) to (x1, y1) crosses no obstacle. The line takes one cell per
// step of gridDistance. half (1 or -1) says which cell it takes when it passes exactly between two. A
// diagonal step between two obstacles is blocked, as it is for a creature that moves
function isLineClear(grid: Grid, x0: number, y0: number, x1: number, y1: number, half: number): boolean {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    let x = x0;
    let y = y0;
    for (let i = 1; i <= steps; i++) {
        // rounded to the closest cell; a half goes up with half 1 and down with half -1
        const nextX = half > 0 ? Math.floor(x0 + (2 * i * dx + steps) / (2 * steps))
            : Math.ceil(x0 + (2 * i * dx - steps) / (2 * steps));
        const nextY = half > 0 ? Math.floor(y0 + (2 * i * dy + steps) / (2 * steps))
            : Math.ceil(y0 + (2 * i * dy - steps) / (2 * steps));
        if (grid.cell(nextX, nextY).isSolid) return false;
        if (nextX !== x && nextY !== y && grid.cell(nextX, y).isSolid && grid.cell(x, nextY).isSolid) return false;
        x = nextX;
        y = nextY;
    }
    return true;
}

// whether a creature in (x0, y0) sees the cell (x1, y1): only obstacles block the sight, not creatures.
// A line that passes exactly between two cells is blocked only if it is on both sides, so the sight is
// symmetric: if one cell sees another, the other sees it
export function hasLineOfSight(grid: Grid, x0: number, y0: number, x1: number, y1: number): boolean {
    if (!grid.hasObstacles) return true;
    return isLineClear(grid, x0, y0, x1, y1, 1) || isLineClear(grid, x0, y0, x1, y1, -1);
}

// detectAll and detectClosest ignore obstacles. The sensors and actions of the creatures use
// detectClosestClassified, which does not see through them

// returns creatures inside radius distance, but those of the origin cell. A cell can give two
// (a plant and an animal), the plant first
export function detectAll(grid: Grid, origin: GridPosition, radius: number): DetectedCreature[] {
    const absRadius = Math.abs(radius);
    const detected: DetectedCreature[] = [];
    const x0 = origin[0];
    const y0 = origin[1];
    // Boundaries to check, both inclusive
    const topLeft = grid.clamp(x0 - absRadius, y0 - absRadius);
    const bottomRight = grid.clamp(x0 + absRadius, y0 + absRadius);

    for (let i = topLeft[0]; i <= bottomRight[0]; i++) {
        for (let j = topLeft[1]; j <= bottomRight[1]; j++) {
            if (!(i == x0 && j == y0)) {  // Checking if not the origin
                const cell = grid.cell(i, j);
                for (const creature of [cell.plant, cell.animal]) {
                    if (creature == null) continue;
                    const position: GridPosition = [i, j];
                    const distance = gridDistance(origin, position);
                    if (distance <= absRadius) {
                        detected.push({
                            position: position,
                            distance: distance,
                            genus: creature._genus
                        });
                    }
                }
            }
        }
    }
    return detected;
}

// the creature in cell (i, j) if it is of the given genus (any genus if undefined), otherwise
// null. The animal of the cell if both match, as it comes after the plant in detectAll
function matching(grid: Grid, i: number, j: number, genus?: Genus): Creature | null {
    const cell = grid.cell(i, j);
    const animal = cell.animal;
    if (animal != null && (genus === undefined || animal._genus === genus)) return animal;
    const plant = cell.plant;
    return plant != null && (genus === undefined || plant._genus === genus) ? plant : null;
}

// returns the closest creature inside radius distance, of the given genus if there is one.
// The prey sensors call it for every creature at every step, so instead of collecting every
// creature around (detectAll) it searches ring by ring and stops at the first ring with a match.
// It returns the same creature as detectAll + the closest: the same bounds, and among creatures
// at the same distance the last one in detectAll's order (by x, then by y)
export function detectClosest(grid: Grid, origin: GridPosition, radius: number, genus?: Genus): DetectedCreature | null {
    const absRadius = Math.abs(radius);
    const x0 = origin[0];
    const y0 = origin[1];
    // same bounds as detectAll, both inclusive
    const [minX, minY] = grid.clamp(x0 - absRadius, y0 - absRadius);
    const [maxX, maxY] = grid.clamp(x0 + absRadius, y0 + absRadius);

    for (let distance = 1; distance <= absRadius; distance++) {
        const fromX = Math.max(x0 - distance, minX);
        const toX = Math.min(x0 + distance, maxX);
        const fromY = Math.max(y0 - distance, minY);
        const toY = Math.min(y0 + distance, maxY);
        // keeps the last match, like the order of detectAll.
        // No closure here: this runs for every creature at every step, and a closure created per ring
        // is slow under tsx (headless runner), which wraps every function it creates to keep its name
        let found: Creature | null = null;
        let foundX = 0;
        let foundY = 0;

        for (let i = fromX; i <= toX; i++) {
            if (i === x0 - distance || i === x0 + distance) {
                // a side of the ring: the whole column
                for (let j = fromY; j <= toY; j++) {
                    const creature = matching(grid, i, j, genus);
                    if (creature) { found = creature; foundX = i; foundY = j; }
                }
            } else {
                // inside the ring: only its top and bottom cells
                if (y0 - distance >= fromY) {
                    const creature = matching(grid, i, y0 - distance, genus);
                    if (creature) { found = creature; foundX = i; foundY = y0 - distance; }
                }
                if (y0 + distance <= toY) {
                    const creature = matching(grid, i, y0 + distance, genus);
                    if (creature) { found = creature; foundX = i; foundY = y0 + distance; }
                }
            }
        }
        if (found) {
            return { position: [foundX, foundY], distance: distance, genus: found._genus };
        }
    }
    return null;
}

// what the last call of detectClosestClassified did: the cells it read, the measure of its work
// (it grows with the square of the radius when nothing is found). Read right after the call; a
// shared object instead of a field of the result, so that a search that finds nothing allocates nothing
export const lastSearch = { cellsRead: 0 };

export interface ClassifiedCreature extends DetectedCreature {
    // what classify returned for it, never 0
    value: number;
}

// returns the closest creature for which classify(searcher, creature) is not 0, with that value,
// within plantRadius for plants and unknown creatures and within animalRadius for animals (a
// radius of 0 skips them). The other creature of the origin cell (a plant under an animal, an
// animal on a plant) is at distance 0. Then the same rings, bounds and order as detectClosest:
// among creatures at the same distance, the last one by x, then by y, and in a cell the animal
// after the plant. A creature behind an obstacle (hasLineOfSight) is skipped, and the search goes on
// past it; the cells of the line of sight do not count in cellsRead. classify gets the searcher so that callers need no closure per search
export function detectClosestClassified(grid: Grid, origin: GridPosition, plantRadius: number, animalRadius: number,
        searcher: Creature, classify: (searcher: Creature, creature: Creature) => number): ClassifiedCreature | null {
    lastSearch.cellsRead = 0;
    const absPlantRadius = Math.abs(plantRadius);
    const absAnimalRadius = Math.abs(animalRadius);
    const absRadius = Math.max(absPlantRadius, absAnimalRadius);
    const x0 = origin[0];
    const y0 = origin[1];
    if (absRadius === 0) return null;
    const [minX, minY] = grid.clamp(x0 - absRadius, y0 - absRadius);
    const [maxX, maxY] = grid.clamp(x0 + absRadius, y0 + absRadius);

    // the origin cell, which the searcher knows without searching: not counted in cellsRead
    const originCell = grid.cell(x0, y0);
    const other = searcher == null ? null
        : originCell.animal === searcher ? originCell.plant
        : originCell.plant === searcher ? originCell.animal : null;
    if (other != null && (other.inAnimalSlot ? absAnimalRadius > 0 : absPlantRadius > 0)) {
        const value = classify(searcher, other);
        if (value !== 0) return { position: [x0, y0], distance: 0, genus: other._genus, value: value };
    }

    for (let distance = 1; distance <= absRadius; distance++) {
        const fromX = Math.max(x0 - distance, minX);
        const toX = Math.min(x0 + distance, maxX);
        const fromY = Math.max(y0 - distance, minY);
        const toY = Math.min(y0 + distance, maxY);
        // past one of the radii a ring skips plants or animals
        const plantsIn = distance <= absPlantRadius;
        const animalsIn = distance <= absAnimalRadius;
        let found: Creature | null = null;
        let foundValue = 0;
        let foundX = 0;
        let foundY = 0;

        for (let i = fromX; i <= toX; i++) {
            // a side of the ring is the whole column; inside the ring, only its top and bottom cells
            const side = i === x0 - distance || i === x0 + distance;
            const step = side ? 1 : 2 * distance;
            for (let j = side ? fromY : y0 - distance; j <= toY; j += step) {
                if (j < fromY) continue;
                lastSearch.cellsRead++;
                const cell = grid.cell(i, j);
                const plant = cell.plant;
                if (plant != null && plantsIn) {
                    const value = classify(searcher, plant);
                    if (value !== 0 && hasLineOfSight(grid, x0, y0, i, j)) { found = plant; foundValue = value; foundX = i; foundY = j; }
                }
                const animal = cell.animal;
                if (animal != null && animalsIn) {
                    const value = classify(searcher, animal);
                    if (value !== 0 && hasLineOfSight(grid, x0, y0, i, j)) { found = animal; foundValue = value; foundX = i; foundY = j; }
                }
            }
        }
        if (found) {
            return { position: [foundX, foundY], distance: distance, genus: found._genus, value: foundValue };
        }
    }
    return null;
}
