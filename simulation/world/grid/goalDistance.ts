import type { Grid } from "./Grid";

// offsets of the 8 neighbours, kept here so that Grid.ts and this module do not import each other
const neighbours8X = [-1, -1, 1, 1, -1, 1, 0, 0];
const neighbours8Y = [0, 1, -1, 1, -1, 0, -1, 1];

/** the distance of a cell that cannot reach the goal */
export const UNREACHABLE = -1;

/**
 * The distance of every cell to the goal of Goal Distance selection: the reproduction areas
 * (areaType 0). It is the least number of steps a creature needs to get there along free cells,
 * moving as Creature.move() lets it: to the 8 neighbours, and diagonally only when one of the two
 * cells beside the diagonal is free. Only obstacles block; creatures do not, since they move.
 * Cells are indexed y * size + x. Solid cells and cells cut off from the goal are UNREACHABLE.
 * Returns null when the map has no reproduction area with a free cell.
 */
export function computeGoalDistances(grid: Grid): Int32Array | null {
  const size = grid.size;
  const distances = new Int32Array(size * size).fill(UNREACHABLE);
  const solid = (x: number, y: number) => grid.cell(x, y).isSolid;

  // breadth-first search from every free cell of the goal at once
  const queue = new Int32Array(size * size);
  let head = 0;
  let tail = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cell = grid.cell(x, y);
      if (!cell.isSolid && cell.objects.some((obj) => obj.areaType === 0)) {
        distances[y * size + x] = 0;
        queue[tail++] = y * size + x;
      }
    }
  }
  if (tail === 0) return null;

  while (head < tail) {
    const index = queue[head++];
    const x = index % size;
    const y = (index - x) / size;
    const next = distances[index] + 1;
    for (let k = 0; k < 8; k++) {
      const dx = neighbours8X[k];
      const dy = neighbours8Y[k];
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
      const neighbour = ny * size + nx;
      if (distances[neighbour] !== UNREACHABLE || solid(nx, ny)) continue;
      // the same two side cells block the diagonal in both directions
      if (dx !== 0 && dy !== 0 && solid(x + dx, y) && solid(x, y + dy)) continue;
      distances[neighbour] = next;
      queue[tail++] = neighbour;
    }
  }
  return distances;
}
