import type { GridPosition } from "./grid/Grid";

/** The square of the world a WorldCanvas shows: its top-left cell and how many cells it has on each side */
export interface WorldView { x: number; y: number; cells: number }

/** the cells on each side of the magnifier, from the closest to the widest. Odd, so the followed cell is in the middle */
export const LENS_CELLS = [11, 21, 41, 81];
export const LENS_CELLS_DEFAULT = 21;

/** The view of the given side centred on a cell, moved as needed to stay inside the world */
export function lensView(center: GridPosition, cells: number, worldSize: number): WorldView {
  const side = Math.min(cells, worldSize);
  const start = (value: number) => Math.min(Math.max(Math.round(value) - Math.floor(side / 2), 0), worldSize - side);
  return { x: start(center[0]), y: start(center[1]), cells: side };
}

/** The cell in the middle of a view: lensView() of it gives the same view back */
export function lensCenter(view: WorldView): GridPosition {
  return [view.x + Math.floor(view.cells / 2), view.y + Math.floor(view.cells / 2)];
}

/**
 * The next side when zooming in (-1) or out (1), or null when there is none. A side that would
 * already show the whole world is the last one
 */
export function nextLensCells(cells: number, direction: -1 | 1, worldSize: number): number | null {
  if (direction === 1) {
    return cells >= worldSize ? null : LENS_CELLS.find((side) => side > cells) ?? null;
  }
  const smaller = LENS_CELLS.filter((side) => side < Math.min(cells, worldSize));
  return smaller.length > 0 ? smaller[smaller.length - 1] : null;
}
