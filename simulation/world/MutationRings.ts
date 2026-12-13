import type WorldGenerations from "../generations/WorldGenerations";

/** how long a ring lasts, in milliseconds of real time, whatever the speed of the simulation */
export const MUTATION_RING_DURATION_MS = 800;
/** the most rings drawn at once: with many mutations only the latest ones are shown */
export const MUTATION_RINGS_MAX = 30;

interface Ring { x: number; y: number; start: number }

/**
 * The rings of the world view that mark the births with a mutated genome in continuous runs
 * (WorldGenerations.recentMutationBirths). Each one grows from the child's cell and fades out.
 * Times are in real milliseconds (performance.now()), so a ring can be seen at any speed.
 */
export default class MutationRings {
  private rings: Ring[] = [];
  private generations: WorldGenerations | null = null;
  private seen = 0;

  /**
   * Starts a ring for every mutation birth not seen yet. Disabled, it only marks them seen, so
   * turning it on does not show old births. A new WorldGenerations (a restart or a loaded
   * simulation) starts over without rings.
   */
  collect(generations: WorldGenerations, now: number, enabled: boolean): void {
    if (generations !== this.generations) {
      this.generations = generations;
      this.seen = generations.mutationBirthCount;
      this.rings = [];
      return;
    }
    if (enabled) {
      for (const birth of generations.recentMutationBirths) {
        if (birth.index > this.seen) this.rings.push({ x: birth.x, y: birth.y, start: now });
      }
    }
    this.seen = generations.mutationBirthCount;
    this.prune(now);
    if (this.rings.length > MUTATION_RINGS_MAX) this.rings.splice(0, this.rings.length - MUTATION_RINGS_MAX);
  }

  clear(): void {
    this.rings = [];
  }

  /** whether some ring is still visible at this time, so the overlay must keep being redrawn */
  isActive(now: number): boolean {
    this.prune(now);
    return this.rings.length > 0;
  }

  /** draws the rings on a context whose cells are cellWidth by cellHeight pixels */
  draw(ctx: CanvasRenderingContext2D, cellWidth: number, cellHeight: number, now: number): void {
    this.prune(now);
    if (this.rings.length === 0) return;
    const cell = Math.min(cellWidth, cellHeight);
    const startRadius = Math.max(cell * 0.6, 3);
    const endRadius = Math.max(cell * 4, 18);
    ctx.save();
    for (const ring of this.rings) {
      const t = Math.min(Math.max((now - ring.start) / MUTATION_RING_DURATION_MS, 0), 1);
      const eased = 1 - (1 - t) * (1 - t);  // fast at first, slower at the end
      const radius = startRadius + (endRadius - startRadius) * eased;
      const centerX = (ring.x + 0.5) * cellWidth;
      const centerY = (ring.y + 0.5) * cellHeight;
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
      // yellow with a dark outline, visible on any creature or object colour
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#000";
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffd400";
      ctx.stroke();
    }
    ctx.restore();
  }

  private prune(now: number): void {
    if (this.rings.length > 0 && now - this.rings[0].start >= MUTATION_RING_DURATION_MS) {
      this.rings = this.rings.filter((ring) => now - ring.start < MUTATION_RING_DURATION_MS);
    }
  }
}
