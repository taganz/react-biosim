/**
 * The cell boundary at a fraction of the world size, rounded down. The small tolerance keeps a sum
 * such as 0.3 + 0.6 (0.8999…) from falling one cell short.
 */
export function toCell(fraction: number, worldSize: number): number {
  return Math.floor(fraction * worldSize + 1e-9);
}
