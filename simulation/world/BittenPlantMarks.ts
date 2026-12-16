import type WorldController from "./WorldController";

/** how many steps the mark of a bitten plant lasts, fading out */
export const BITTEN_MARK_STEPS = 20;

/** the colour of the marks when none is chosen: a grey, so they do not stand out over the world */
export const BITTEN_MARK_COLOR_DEFAULT = "#808080";

/** the step of the world now */
export interface WorldStep { currentGen: number; currentStep: number; stepsPerGen: number }

/**
 * Steps since a bite (generation and step), or null if never (gen null), in the future (after a
 * restart) or too long ago. The step counter starts over with every generation; continuous runs
 * count across it, while generational runs start each generation with a new world, so only bites
 * of the current generation count
 */
export function stepsSinceBitten(
  gen: number | null, step: number, world: WorldStep, continuous: boolean
): number | null {
  if (gen === null) return null;
  let steps: number;
  if (gen === world.currentGen) steps = world.currentStep - step;
  else if (continuous && gen === world.currentGen - 1) steps = world.currentStep + world.stepsPerGen - step;
  else return null;
  return steps >= 0 && steps < BITTEN_MARK_STEPS ? steps : null;
}

/**
 * Draws an outline of the given colour, fading out over BITTEN_MARK_STEPS steps, around every living plant a
 * predator bit and every cell where a bite killed a plant (WorldGenerations.recentPlantKills).
 * The outline goes around the cell, so it can be seen with the herbivore that is eating standing
 * on it. Drawn on the overlay of the world view (cells cellWidth by cellHeight pixels), so saved
 * images and GIFs leave it out.
 */
export function drawBittenPlants(
  ctx: CanvasRenderingContext2D, world: WorldController, cellWidth: number, cellHeight: number,
  color: string = BITTEN_MARK_COLOR_DEFAULT
): void {
  const generations = world.generations;
  const continuous = generations.isContinuous;
  // thin, so the marks do not stand out over the world
  const lineWidth = Math.max(Math.min(cellWidth, cellHeight) * 0.15, 1);
  ctx.save();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = color;
  const mark = (x: number, y: number, steps: number) => {
    ctx.globalAlpha = 1 - steps / BITTEN_MARK_STEPS;
    // the line is centred on the rectangle: it goes half a line outside the cell
    ctx.strokeRect(x * cellWidth - lineWidth / 2, y * cellHeight - lineWidth / 2,
      cellWidth + lineWidth, cellHeight + lineWidth);
  };

  const creatures = generations.currentCreatures;
  for (let i = 0; i < creatures.length; i++) {
    const creature = creatures[i];
    if (creature.lastBittenGen === null || !creature.isAlive || creature._genus !== "plant") continue;
    const steps = stepsSinceBitten(creature.lastBittenGen, creature.lastBittenStep, world, continuous);
    if (steps !== null) mark(creature.position[0], creature.position[1], steps);
  }
  for (const kill of generations.recentPlantKills) {
    const steps = stepsSinceBitten(kill.gen, kill.step, world, continuous);
    if (steps !== null) mark(kill.x, kill.y, steps);
  }
  ctx.restore();
}
