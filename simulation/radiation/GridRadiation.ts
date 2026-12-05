import WorldObject from "../world/objects/WorldObject";

/** below this the radiation a pulse added is gone: the cell is back at its normal level */
const EXCESS_EPSILON = 1e-3;

/**
 * The radiation of every cell (index y * size + x), as a multiple of the mutation probabilities.
 * Each cell has a normal level, set by the radiation areas (areaType 3) of the map: the sum of
 * the weights of the areas that cover it, or 1 everywhere when the map has none. A pulse raises
 * the cells of a circle, and every step the radiation above the normal level falls by the same
 * fraction (exponential decay with a half-life in steps). See docs/model/world.md
 */
export default class GridRadiation {
  readonly size: number;
  /** the normal level of each cell */
  readonly base: Float64Array;
  /** the current level of each cell */
  readonly level: Float64Array;
  /** some cell is above its normal level: decay() has work to do */
  hasExcess = false;

  constructor(size: number, cellObjects: (x: number, y: number) => WorldObject[], hasAreas: boolean) {
    this.size = size;
    this.base = new Float64Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let weight = 1;
        if (hasAreas) {
          weight = 0;
          const objects = cellObjects(x, y);
          for (let i = 0; i < objects.length; i++) {
            const obj = objects[i] as { areaType?: number, radiation?: number };
            if (obj.areaType === 3) weight += Math.max(0, obj.radiation ?? 0);
          }
        }
        this.base[y * size + x] = weight;
      }
    }
    this.level = Float64Array.from(this.base);
  }

  at(x: number, y: number): number {
    return this.level[y * this.size + x];
  }

  /**
   * Raises the radiation of the cells within radius of (cx, cy): intensity at the centre,
   * falling linearly with the distance to intensity / (radius + 1) at the edge.
   * Returns the number of cells raised
   */
  pulse(cx: number, cy: number, radius: number, intensity: number): number {
    if (!(intensity > 0) || !(radius >= 0)) return 0;
    const size = this.size;
    const r = Math.floor(radius);
    let cells = 0;
    for (let y = Math.max(0, cy - r); y <= Math.min(size - 1, cy + r); y++) {
      for (let x = Math.max(0, cx - r); x <= Math.min(size - 1, cx + r); x++) {
        const distance = Math.hypot(x - cx, y - cy);
        if (distance > radius) continue;
        this.level[y * size + x] += intensity * (1 - distance / (radius + 1));
        cells++;
      }
    }
    if (cells > 0) this.hasExcess = true;
    return cells;
  }

  /** one step of decay: the radiation above the normal level is multiplied by 0.5^(1 / halfLife) */
  decay(halfLife: number): void {
    if (!this.hasExcess) return;
    const factor = halfLife > 0 ? Math.pow(0.5, 1 / halfLife) : 0;
    let remaining = false;
    for (let i = 0; i < this.level.length; i++) {
      const excess = this.level[i] - this.base[i];
      if (excess === 0) continue;
      if (excess * factor < EXCESS_EPSILON) {
        this.level[i] = this.base[i];
      } else {
        this.level[i] = this.base[i] + excess * factor;
        remaining = true;
      }
    }
    this.hasExcess = remaining;
  }

  /** the radiation above the normal level of all the cells */
  get totalExcess(): number {
    if (!this.hasExcess) return 0;
    let total = 0;
    for (let i = 0; i < this.level.length; i++) total += this.level[i] - this.base[i];
    return total;
  }

  get maxLevel(): number {
    let max = 0;
    for (let i = 0; i < this.level.length; i++) if (this.level[i] > max) max = this.level[i];
    return max;
  }

  /** the radiation above the normal level of every cell, row by row; what restoreExcess() puts back */
  excess(): number[] {
    const excess: number[] = [];
    for (let i = 0; i < this.level.length; i++) excess.push(this.level[i] - this.base[i]);
    return excess;
  }

  /** puts back the excess of excess(), over the normal levels of this map. False if the size differs */
  restoreExcess(excess: number[]): boolean {
    if (excess.length !== this.level.length) return false;
    let remaining = false;
    for (let i = 0; i < excess.length; i++) {
      const value = Math.max(0, excess[i]);
      this.level[i] = this.base[i] + value;
      if (value > 0) remaining = true;
    }
    this.hasExcess = remaining;
    return true;
  }
}
