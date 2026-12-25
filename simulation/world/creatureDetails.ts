import type Creature from "../creature/Creature";
import type WorldController from "./WorldController";
import type { WorldView } from "./worldLens";
import { stepsSinceBitten, WorldStep } from "./BittenPlantMarks";

/*
What the magnifier draws of each creature besides its colour: a shape for its kind, the direction of
its last move, its mass and its latest attack. It only reads the creatures.
*/

/** from this many pixels per cell, the shapes and the directions can be told apart */
export const DETAIL_MIN_CELL_PIXELS = 8;
/** and from this many, the mass bars */
export const MASS_BAR_MIN_CELL_PIXELS = 14;
/** how many steps the mark of an attack lasts, fading out */
export const ATTACK_MARK_STEPS = 4;

/** the mass between the one it starves at (0) and its maximum (1), or null without metabolism, when it does not change */
export function massLevel(creature: Creature): number | null {
  const { _metabolismEnabled, _minMass, _maxMass, mass } = creature._mass;
  if (!_metabolismEnabled || _maxMass <= _minMass) return null;
  return Math.min(Math.max((mass - _minMass) / (_maxMass - _minMass), 0), 1);
}

/** how visible the mark of the creature's latest attack is now, from 1 (just made) to 0 (none, or faded out) */
export function attackMarkOpacity(
  creature: Pick<Creature, "lastAttackGen" | "lastAttackStep">, world: WorldStep, continuous: boolean
): number {
  const steps = stepsSinceBitten(creature.lastAttackGen, creature.lastAttackStep, world, continuous);
  return steps === null ? 0 : Math.max(1 - steps / ATTACK_MARK_STEPS, 0);
}

/**
 * Fills the shape of a creature in its cell, in the current colour: a disc for a plant and a square
 * for the rest, smaller for a small animal, so the plant under it shows
 */
export function fillCreatureShape(
  ctx: CanvasRenderingContext2D, creature: Creature, x: number, y: number, width: number, height: number
): void {
  if (creature._trophicLevel === "plant") {
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, 2 * Math.PI);
    ctx.fill();
    return;
  }
  const share = creature._trophicLevel === "animal_small" ? 0.7 : creature._trophicLevel === "animal_large" ? 0.9 : 1;
  ctx.fillRect(x + (width * (1 - share)) / 2, y + (height * (1 - share)) / 2, width * share, height * share);
}

/** Draws the directions, masses and attacks of the creatures of the view, on a context whose origin is cell 0, 0 */
export function drawCreatureDetails(
  ctx: CanvasRenderingContext2D, world: WorldController, view: WorldView, cellWidth: number, cellHeight: number
): void {
  const cell = Math.min(cellWidth, cellHeight);
  const { currentCreatures, isContinuous } = world.generations;
  const inView = (x: number, y: number) =>
    x >= view.x && x < view.x + view.cells && y >= view.y && y < view.y + view.cells;
  const attackers: Creature[] = [];

  ctx.save();
  for (let i = 0; i < currentCreatures.length; i++) {
    const creature = currentCreatures[i];
    if (!creature.isAlive) continue;
    const [x, y] = creature.position;
    // an attacker just outside the view can have its target inside
    if (attackMarkOpacity(creature, world, isContinuous) > 0
      && (inView(x, y) || inView(creature.lastAttackCell[0], creature.lastAttackCell[1]))) attackers.push(creature);
    if (cell < DETAIL_MIN_CELL_PIXELS || !inView(x, y)) continue;
    // the animal on a plant hides the plant's
    if (!creature.inAnimalSlot && world.grid.cell(x, y).animal) continue;
    drawDirection(ctx, creature, cellWidth, cellHeight, cell);
    if (cell >= MASS_BAR_MIN_CELL_PIXELS) drawMassBar(ctx, creature, cellWidth, cellHeight);
  }
  // over every creature
  for (const creature of attackers) {
    ctx.globalAlpha = attackMarkOpacity(creature, world, isContinuous);
    drawAttack(ctx, creature, cellWidth, cellHeight, cell);
  }
  ctx.restore();
}

// a triangle that points where it last moved: solid if it was in this step, faint if it is still now
function drawDirection(ctx: CanvasRenderingContext2D, creature: Creature, cellWidth: number, cellHeight: number, cell: number): void {
  const [dx, dy] = creature.lastMovement;
  if (dx === 0 && dy === 0) return;
  const { position, lastPosition } = creature;
  const moved = position[0] !== lastPosition[0] || position[1] !== lastPosition[1];
  const size = cell * 0.2;
  ctx.save();
  ctx.globalAlpha = moved ? 1 : 0.35;
  ctx.translate((position[0] + 0.5) * cellWidth, (position[1] + 0.45) * cellHeight);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.8, size * 0.9);
  ctx.lineTo(-size * 0.8, -size * 0.9);
  ctx.closePath();
  // white with a dark outline, visible on any colour
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(cell * 0.08, 1.5);
  ctx.strokeStyle = "#000";
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.restore();
}

// along the bottom of the cell: red when it is about to starve, green when it is full
function drawMassBar(ctx: CanvasRenderingContext2D, creature: Creature, cellWidth: number, cellHeight: number): void {
  const level = massLevel(creature);
  if (level === null) return;
  const x = (creature.position[0] + 0.1) * cellWidth;
  const y = (creature.position[1] + 0.8) * cellHeight;
  const width = cellWidth * 0.8;
  const height = Math.max(cellHeight * 0.14, 3);
  ctx.fillStyle = "#000";
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = `hsl(${Math.round(level * 120)}, 90%, 50%)`;
  ctx.fillRect(x + 1, y + 1, (width - 2) * level, height - 2);
}

// a red line to the cell it attacked and a red square around it: full if it bit something, dashed if it missed
function drawAttack(ctx: CanvasRenderingContext2D, creature: Creature, cellWidth: number, cellHeight: number, cell: number): void {
  const [x, y] = creature.position;
  const [targetX, targetY] = creature.lastAttackCell;
  ctx.lineWidth = Math.max(cell * 0.12, 1.5);
  ctx.strokeStyle = "#ff1a1a";
  ctx.setLineDash(creature.lastAttackBit ? [] : [cell * 0.2, cell * 0.2]);
  ctx.strokeRect(targetX * cellWidth, targetY * cellHeight, cellWidth, cellHeight);
  ctx.beginPath();
  ctx.moveTo((x + 0.5) * cellWidth, (y + 0.5) * cellHeight);
  ctx.lineTo((targetX + 0.5) * cellWidth, (targetY + 0.5) * cellHeight);
  ctx.stroke();
}
