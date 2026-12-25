import Creature from "../creature/Creature";
import {GridPosition} from "./grid/Grid"
import WorldController from "./WorldController";
import { drawZoneNumbers } from "../generations/population/spawnZones";
import type { WorldView } from "./worldLens";


export default class WorldCanvas {
  
  worldController : WorldController;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  size: number;  // world size (not canvas size!), used for conversion
  showWater: boolean = false;  // paint the water of the empty cells under the creatures
  // the colour of a full cell when showing the water; an empty one is the grey background
  waterColor: [number, number, number] = [30, 90, 220];
  showRadiation: boolean = false;  // paint the radiation of the cells under the creatures
  showGeneration: boolean = true;  // write the generation number in the top-left corner
  // the colour of each creature, in place of its own (Creature.getColor()): a page can colour by lineage
  colorOf: ((creature: Creature) => string) | null = null;
  showZoneNumbers: boolean = true;  // write the number of each spawn zone on it
  // fills the shape of a creature in its cell, in place of the whole cell
  fillShape: ((ctx: CanvasRenderingContext2D, creature: Creature, x: number, y: number, width: number, height: number) => void) | null = null;
  view: WorldView | null = null;  // the part of the world to show, enlarged to fill the canvas; null shows it all
    
  constructor(worldController: WorldController, canvas: HTMLCanvasElement)  {
    this.worldController = worldController;
    if (canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
      this.size = worldController.simData.worldControllerData.size;    
      //console.log("WorldCanvas started. Size: ", this.size);
    } else {
      throw new Error("Cannot found canvas");
    }
    
  }

  public mouseEventPosToWorld(e: MouseEvent): GridPosition {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const relativeX = x / rect.width;
    const relativeY = y / rect.height;
    if (this.view) {
      return [
        this.view.x + Math.floor(relativeX * this.view.cells),
        this.view.y + Math.floor(relativeY * this.view.cells),
      ];
    }
    return [
      Math.floor(relativeX * this.size),
      Math.floor(relativeY * this.size),
    ];
  }

  private clearCanvas(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  // assigning width or height reallocates and clears the canvas even when the size is the same
  private resizeCanvas(): void {
    if (this.canvas.width !== this.canvas.clientWidth) this.canvas.width = this.canvas.clientWidth;
    if (this.canvas.height !== this.canvas.clientHeight) this.canvas.height = this.canvas.clientHeight;
  }

  public redraw(): void {
    // in case worldController restarted with a different size
    this.size = this.worldController.simData.worldControllerData.size;    
    this.resizeCanvas();
    this.clearCanvas();
    // the canvas is not reset on every redraw anymore: keep the state of one redraw from leaking into the next
    this.ctx.save();
    // RD
    this.ctx.fillStyle = 'rgba(200, 200, 200, 1)'; // Grey color - ok gif
    this.ctx.fillRect(0, 0,this.canvas.width,this.canvas.height);
    // everything below draws the whole world on the whole canvas: with a view, enlarge it and move
    // the view to the canvas
    const view = this.view;
    if (view) {
      const scale = this.size / view.cells;
      this.ctx.scale(scale, scale);
      this.ctx.translate(-(view.x / this.size) * this.canvas.width, -(view.y / this.size) * this.canvas.height);
    }
    if (this.showWater) this.drawWater();
    if (this.showRadiation) this.drawRadiation();

    //this.selectionMethod?.onDrawBeforeCreatures?.(this);

    // Draw creatures 
    const creatures = this.worldController.generations.currentCreatures;
    const ctx = this.ctx;
    const size = this.size;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const absoluteSize = 1 / size;
    const cellWidth = absoluteSize * width;
    const cellHeight = absoluteSize * height;
    // plants first, then animals over them: an animal on a plant covers it
    for (let pass = 0; pass < 2; pass++) {
      const animals = pass === 1;
      for (let i = 0; i < creatures.length; i++) {
        const creature = creatures[i];
        if (!creature.isAlive || creature.inAnimalSlot !== animals) continue;
        const position = creature.position;
        if (view && (position[0] < view.x || position[0] >= view.x + view.cells
          || position[1] < view.y || position[1] >= view.y + view.cells)) continue;
        ctx.fillStyle = this.colorOf ? this.colorOf(creature) : creature.getColor();
        const x = (position[0] / size) * width;
        const y = (position[1] / size) * height;
        if (this.fillShape) this.fillShape(ctx, creature, x, y, cellWidth, cellHeight);
        else ctx.fillRect(x, y, cellWidth, cellHeight);
      }
    }

    //this.selectionMethod?.onDrawAfterCreatures?.(this);

    // Draw objects. Reproduction areas (areaType 0) only matter to the filter by reproduction area
    // and to the Goal Distance ranking, as its goal, and continuous runs never call the selection method.
    // The Run section can hide the areas (objects with an areaType); obstacles are always drawn
    const generations = this.worldController.generations;
    const showAreas = this.worldController.showObjects;
    const showReproductionAreas = !generations.isContinuous
      && (generations.selectionMethod.filter.name === "ReproductionAreaFilter" || generations.tracksGoalDistance);
    const objects = this.worldController.objects;
    for (let i = 0; i < objects.length; i++) {
      const obj = objects[i];
      if (obj.areaType !== undefined && !showAreas) continue;
      if (obj.areaType === 0 && !showReproductionAreas) continue;
      obj.draw(this.ctx, this.size, this.worldController.simData.constants?.colors);
    }
    if (showAreas && this.showZoneNumbers) drawZoneNumbers(this.ctx, objects);

    // Draw generation #
    if (this.showGeneration) {
      this.ctx.fillStyle = "#000";
      this.ctx.font = "18px Courier";
      this.ctx.fillText("Gen ".concat(this.worldController.currentGen.toString()), 10, 20);
    }
    this.ctx.restore();
}


// Draws a ring around the selected creature on a separate overlay canvas, so the mark
// is never part of the world canvas (and of the GIFs or images saved from it).
// The ring is much larger than the creature (one cell) and white with a black outline,
// so it is visible on any creature or object color.
// drawUnder draws other marks of the overlay (the mutation rings) below the selection.
public drawSelectionOverlay(
  overlay: HTMLCanvasElement,
  creature: Creature | null,
  cell: GridPosition | null = null,
  drawUnder?: (ctx: CanvasRenderingContext2D, cellWidth: number, cellHeight: number) => void
): void {
  // same pixel size and on-screen size as the world canvas, so the ring lines up with the creature
  overlay.width = this.canvas.width;
  overlay.height = this.canvas.height;
  overlay.style.width = `${this.canvas.clientWidth}px`;
  overlay.style.height = `${this.canvas.clientHeight}px`;
  const ctx = overlay.getContext("2d") as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, overlay.width, overlay.height);

  // each axis has its own cell size: the world canvas may not be exactly square
  const cellWidth = overlay.width / this.size;
  const cellHeight = overlay.height / this.size;

  drawUnder?.(ctx, cellWidth, cellHeight);

  if (cell && this.worldController.grid.isTileInsideWorld(cell[0], cell[1])) {
    // a square a bit larger than the cell, so it can be seen on small cells
    const margin = Math.max(Math.min(cellWidth, cellHeight), 4);
    const rect: [number, number, number, number] = [
      cell[0] * cellWidth - margin, cell[1] * cellHeight - margin,
      cellWidth + 2 * margin, cellHeight + 2 * margin,
    ];
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#000";
    ctx.strokeRect(...rect);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#fff";
    ctx.strokeRect(...rect);
  }

  if (!creature || !creature.isAlive) return;
  // a creature from a previous generation or run is not in the world anymore
  if (!this.worldController.generations.currentCreatures.includes(creature)) return;

  const centerX = (creature.position[0] + 0.5) * cellWidth;
  const centerY = (creature.position[1] + 0.5) * cellHeight;
  const radius = Math.max(Math.min(cellWidth, cellHeight) * 2.5, 10);

  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#000";
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#fff";
  ctx.stroke();
}

public setShowRadiation(showRadiation: boolean): void {
  this.showRadiation = showRadiation;
  this.redraw();
}

// Paints each cell purple, more opaque the higher its radiation: 1 (the normal level of a map
// without radiation areas) is faint, 20 almost solid. One pixel per cell, scaled up like the water
private drawRadiation(): void {
  const radiation = this.worldController.grid.radiation;
  const size = this.size;
  if (radiation.size !== size) return;
  const image = new ImageData(size, size);
  const data = image.data;
  for (let i = 0; i < size * size; i++) {
    const alpha = 1 - Math.exp(-radiation.level[i] / 6);
    data[i * 4] = 150;
    data[i * 4 + 1] = 0;
    data[i * 4 + 2] = 220;
    data[i * 4 + 3] = Math.round(220 * alpha);
  }
  const radiationCanvas = document.createElement("canvas");
  radiationCanvas.width = size;
  radiationCanvas.height = size;
  (radiationCanvas.getContext("2d") as CanvasRenderingContext2D).putImageData(image, 0, 0);
  this.ctx.imageSmoothingEnabled = false;
  this.ctx.drawImage(radiationCanvas, 0, 0, this.canvas.width, this.canvas.height);
}

// the circle a radiation pulse would cover, centred on a cell
public drawCircleStroke(x: number, y: number, radius: number, color: string): void {
  const cellWidth = this.canvas.width / this.size;
  const cellHeight = this.canvas.height / this.size;
  this.ctx.save();
  this.ctx.beginPath();
  this.ctx.ellipse((x + 0.5) * cellWidth, (y + 0.5) * cellHeight,
    (radius + 0.5) * cellWidth, (radius + 0.5) * cellHeight, 0, 0, 2 * Math.PI);
  this.ctx.lineWidth = 2;
  this.ctx.strokeStyle = color;
  this.ctx.stroke();
  this.ctx.restore();
}

public setShowWater(showWater: boolean): void {
  this.showWater = showWater;
  this.redraw();
}

// Paints each empty cell from the grey background (no water) to blue (full),
// by its water as a fraction of its capacity. The image has one pixel per cell
// and is scaled up to the canvas, so it is cheap even for large worlds.
private drawWater(): void {
  const grid = this.worldController.grid;
  const size = this.size;
  const image = new ImageData(size, size);
  const data = image.data;
  const [r0, g0, b0] = [200, 200, 200];  // background grey
  const [r1, g1, b1] = this.waterColor;  // full cell

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cell = grid.cell(x, y);
      const ratio = cell.plant || cell.animal || cell.waterCapacity <= 0
        ? 0
        : Math.min(Math.max(cell.water / cell.waterCapacity, 0), 1);
      const i = (y * size + x) * 4;
      data[i] = r0 + (r1 - r0) * ratio;
      data[i + 1] = g0 + (g1 - g0) * ratio;
      data[i + 2] = b0 + (b1 - b0) * ratio;
      data[i + 3] = 255;
    }
  }

  const waterCanvas = document.createElement("canvas");
  waterCanvas.width = size;
  waterCanvas.height = size;
  (waterCanvas.getContext("2d") as CanvasRenderingContext2D).putImageData(image, 0, 0);
  this.ctx.imageSmoothingEnabled = false;
  this.ctx.drawImage(waterCanvas, 0, 0, this.canvas.width, this.canvas.height);
}


  // used to draw a small rectangle around selected creatures
  public drawRectStroke(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    lineWidth: number
  ): void {
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lineWidth;
    this.ctx.beginPath();
    this.ctx.rect(
      this.canvas.width * (x / this.size),
      this.canvas.height * (y / this.size),
      this.canvas.width * (width / this.size),
      this.canvas.height * (height / this.size)
    );
    this.ctx.stroke();
  }

  /*  NOT USED 15/5/24

  public drawRect(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string
  ): void {
    this.ctx.fillStyle = color;

    this.ctx.beginPath();
    this.ctx.rect(
      this.canvas.width * (x / this.size),
      this.canvas.height * (y / this.size),
      this.canvas.width * (width / this.size),
      this.canvas.height * (height / this.size)
    );
    this.ctx.fill();
  }
  */

  
  /*  NOT USED 15/5/24


  public drawEllipse(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string
  ): void {
    const radiusX = width / 2;
    const radiusY = height / 2;
    this.ctx.fillStyle = color;

    this.ctx.beginPath();
    this.ctx.ellipse(
      this.canvas.width * ((x + radiusX) / this.size),
      this.canvas.height * ((y + radiusY) / this.size),
      this.canvas.width * (radiusX / this.size),
      this.canvas.height * (radiusY / this.size),
      0,
      0,
      2 * Math.PI
    );
    this.ctx.fill();
  }

  */

  /*  NOT USED 15/5/24

  public drawRelativeRect(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string
  ): void {
    this.ctx.fillStyle = color;

    this.ctx.beginPath();
    this.ctx.rect(
      this.canvas.width * x,
      this.canvas.height * y,
      this.canvas.width * width,
      this.canvas.height * height
    );
    this.ctx.fill();
  }

  */

    /*  NOT USED 15/5/24
  public isInsideRelativeRect(
    x: number,
    y: number,
    recX: number,
    recY: number,
    recWidth: number,
    recHeight: number
  ): boolean {
    const absoluteWidth = this.size * recWidth;
    const absoluteHeight = this.size * recHeight;
    const absoluteX = this.size * recX;
    const absoluteY = this.size * recY;

    return (
      x >= absoluteX &&
      x < absoluteX + absoluteWidth &&
      y >= absoluteY &&
      y < absoluteY + absoluteHeight
    );
  }
  */
}
