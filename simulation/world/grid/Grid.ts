//import { max } from "d3";
import WorldGenerations from "@/simulation/generations/WorldGenerations";
import Creature from "../../creature/Creature";
import WorldObject from "../objects/WorldObject";
import {Direction4} from '@/simulation/world/direction';
import { random, randomInt, shuffle } from "@/simulation/helpers/random";
import GridRadiation from "@/simulation/radiation/GridRadiation";
import { computeGoalDistances, UNREACHABLE } from "./goalDistance";


// A cell holds up to two creatures: a plant (or an unknown creature) and an animal. Each place
// holds one creature; an obstacle (isSolid) holds none
export type GridCell = {
    plant: Creature | null;
    animal: Creature | null;
    objects: WorldObject[];
    isSolid: boolean;
    water: number;   // the amount of water the cell holds
    waterCapacity : number;  // the amount of water the cell can hold
  };

 
export type GridPosition = [number, number];

// offsets of the 8 neighbours of a cell
export const neighbours8X = [-1, -1, 1, 1, -1, 1, 0, 0];
export const neighbours8Y = [0, 1, -1, 1, -1, 0, -1, 1];
// indices of the free neighbours found by getNearByAvailablePosition. Shared, but filled and read
// within one call that calls nothing that could use it again
const freeNeighbours = new Int8Array(8);
// cells (y * size + x) of the free cells of one ring, for getFarthestAvailablePosition. Shared in the
// same way; it grows when a ring needs more room
let freeRing = new Int32Array(32);

// export type Grid = Array<Array<GridPoint>>;

export class Grid { 
    
  _grid : Array<Array<GridCell>>;
  _size : number;
  _objects : WorldObject[];
  /** the radiation of each cell, set by the radiation areas and raised by pulses */
  radiation : GridRadiation;
  /** whether an object of the map is an obstacle: without any, nothing blocks the sight */
  readonly hasObstacles : boolean;

  constructor(size: number, objects: WorldObject[], cellWaterCapacityDefault: number) {
    this._grid = [];
    this._size = size;

    // Generate pixels of objects
    this._objects = objects;
    this.hasObstacles = objects.some((obj) => obj.areaType === undefined);
    for (let i = 0; i < this._objects.length; i++) {
      this._objects[i].computePixels(this._size);
    }

    // create grid initializing with empty cells
    for (let y = 0; y < this._size; y++) {
      const row: Array<GridCell> = [];
      for (let x = 0; x < this._size; x++) {
        row.push({ plant: null, animal: null, objects: [], isSolid: false, water: 0, waterCapacity: cellWaterCapacityDefault});
      }
      this.addRow(row);
    }

    // Check objects
    for (
      let objectIndex = 0;
      objectIndex < this._objects.length;
      objectIndex++
    ) {
      const obj = this._objects[objectIndex];

      for (let pixelIdx = 0; pixelIdx < obj.pixels.length; pixelIdx++) {
        const [x, y] = obj.pixels[pixelIdx];
        // Set pixel
        //this._grid[x][y].objects.push(obj);
        this._grid[x][y].objects.push(obj);
        // Is it solid?
        if (obj.areaType === undefined) {
          this._grid[x][y].isSolid = true;
        }
      }
    }
    this.radiation = new GridRadiation(
      this._size,
      (x, y) => this._grid[x][y].objects,
      this._objects.some((obj) => obj.areaType === 3)
    );
    //console.log("grid initialized");
  }

  /*
  set waterDefault(waterDefault: number) {
    this._grid.forEach(row => row.forEach(cell => cell.water = waterDefault));
  }
  */
  public addWater(position: GridPosition, water: number) : number {
    const cell = this.cell(position[0], position[1]);
    let waterToAdd = Math.min(water, cell.waterCapacity-cell.water);
    cell.water+= waterToAdd;
    return waterToAdd;
  }
  /*
  public getWater(position: GridPosition, water: number) : number {
    const cell = this.cell(position[0], position[1]);
    let waterToGet = Math.max(water, cell.water);
    cell.water-= waterToGet;
    return waterToGet;
  }
  */
  
  get size() : number {
    return this._size;
  }

  // the distances to the goal of Goal Distance selection, computed the first time they are asked
  // for: the objects of a grid do not change (a new map makes a new grid)
  private _goalDistances : Int32Array | null | undefined = undefined;

  /** see computeGoalDistances(); null on a map without a reproduction area */
  get goalDistances() : Int32Array | null {
    if (this._goalDistances === undefined) this._goalDistances = computeGoalDistances(this);
    return this._goalDistances;
  }

  /** the steps from (x, y) to the goal, or null if there is no goal or it cannot be reached */
  public goalDistanceAt(x: number, y: number) : number | null {
    const distances = this.goalDistances;
    if (distances === null || !this.isTileInsideWorld(x, y)) return null;
    const distance = distances[y * this._size + x];
    return distance === UNREACHABLE ? null : distance;
  }
  get objects() : WorldObject[] {
    return this._objects;
  }
  public addRow(row: GridCell[]) : void {
      this._grid.push(row);
  }

  // add a creature at its position, in the place of its kind (see GridCell)
  public addCreature(creature : Creature) : boolean {
    const animal = creature.inAnimalSlot;
    if (!this.hasRoom(creature.position[0], creature.position[1], animal)) {
        // when doing map hot change the position could be no longuer available
        return false;
      }
    const cell = this._grid[creature.position[0]][creature.position[1]];
    if (animal) cell.animal = creature;
    else cell.plant = creature;
    return true;
  }

  public removeCreature(creature: Creature) : void {
    const cell = this._grid[creature.position[0]][creature.position[1]];
    if (creature.inAnimalSlot) {
      if (cell.animal !== creature) throw new Error("removeCreature: the creature is not in its cell");
      cell.animal = null;
    } else {
      if (cell.plant !== creature) throw new Error("removeCreature: the creature is not in its cell");
      cell.plant = null;
    }
  }

  // moves a creature from its cell to (x, y), which must have room for it (hasRoom); the caller
  // updates its position
  public moveCreature(creature: Creature, x: number, y: number) : void {
    const from = this._grid[creature.position[0]][creature.position[1]];
    const to = this._grid[x][y];
    if (creature.inAnimalSlot) {
      to.animal = creature;
      from.animal = null;
    } else {
      to.plant = creature;
      from.plant = null;
    }
  }

  /** the creature in the animal place of the cell if there is one, otherwise the one in the plant place */
  public occupant(x: number, y: number) : Creature | null {
    const cell = this._grid[x][y];
    return cell.animal ?? cell.plant;
  }

  /** the creature in the place of a kind: the animal place if animal, otherwise the plant place */
  public creatureIn(x: number, y: number, animal: boolean) : Creature | null {
    const cell = this._grid[x][y];
    return animal ? cell.animal : cell.plant;
  }

  // clear creatures, keep other values
  public clearCreatures() {
      for (let y = 0; y < this._size; y++) {
        for (let x = 0; x < this._size; x++) {
          const point = this._grid[x][y];
          point.plant = null;
          point.animal = null;
          // point.obstacle = null;
          // point.areas = [];
        }
      }
  }

  public updateCreatures(creatures : Creature[]) {
    this.clearCreatures();
    for (let i=0; i<creatures.length; i++) {
      this.addCreature(creatures[i]);
    }


  }

  public cell(x: number, y: number) : GridCell {
      return this._grid[x][y];
  } 
  public cellOffsetDirection4(position: GridPosition, offset: Direction4) : GridPosition | null{
    const cells : [number, number, Direction4][]
    = ([[0, 1, "S"], [1, 0, "E"], [-1, 0, "W"], [0, -1, "N"]]);

    for (let i = 0; i < cells.length; i++) {
      if (cells[i][2] === offset) {
          const [x1, y1] = [position[0]+cells[i][0], position[1]+cells[i][1]];
          if (this.isTileInsideWorld(x1, y1)) {   
            return [x1, y1];
          }
      }
    }
    return null;
  }

  public cellByPos(pos: GridPosition) : GridCell {
      return this._grid[pos[0]][pos[1]];
  } 

  public clamp(x: number, y: number): GridPosition {
      const clampedX = Math.min(Math.max(x, 0), this._size-1);
      const clampedY = Math.min(Math.max(y, 0), this._size-1);
      return [clampedX, clampedY];
  }

  public isTileInsideWorld(x: number, y: number): boolean {
      if (x < 0 || y < 0 || x >= this._size || y >= this._size) {
          return false;
      }
      return true;
  }

  public getNeighbour4Creature(position: GridPosition) : Direction4 {
      const cells : [number, number, Direction4][]
        = shuffle([[0, 1, "S"], [1, 0, "E"], [-1, 0, "W"], [0, -1, "N"]]);
      
      for (let i = 0; i<4; i++) {
        const c : [number, number]= [cells[i][0], cells[i][1]];
        const [x, y] = [position[0]+c[0], position[1]+c[1]]; 
        if (this.isTileInsideWorld(x,y)) {
          if (this.occupant(x, y) != null) {
            return cells[i][2];
          }
        }
      }
      return null;
  }

  // whether the cell has neither creature nor obstacle. Used to place creatures whose kind is not
  // known yet (generation 1), so that they start one per cell.
  //TODO not testing x, y inside worldController!
  public isTileEmpty(x: number, y: number): boolean {  
    const cell = this._grid[x][y];
    return !cell.plant && !cell.animal && !cell.isSolid;
  }

  // whether a creature of a kind can stand in the cell: no obstacle and its place free. An animal
  // can stand on a plant, and a plant can grow under an animal. Without a kind (undefined), the
  // cell must be empty (isTileEmpty)
  public hasRoom(x: number, y: number, animal?: boolean): boolean {
    const cell = this._grid[x][y];
    if (cell.isSolid) return false;
    if (animal === undefined) return !cell.plant && !cell.animal;
    return animal ? !cell.animal : !cell.plant;
  }

  public getRandomPosition(): [number, number] {
      return [
        Math.floor(random() * this._size),
        Math.floor(random() * this._size),
      ];
    }

  // Generate a position until it corresponds to an empty tile
  public getRandomAvailablePosition() : GridPosition | null {
    let position: GridPosition;
    // Generate a random starting position
    const startX = Math.floor(random() * this._size);
    const startY = Math.floor(random() * this._size);

    // Iterate over the array starting from the random position
    for (let x = startX; x < startX + this._size; x++) {
        for (let y = startY; y < startY + this._size; y++) {
          // Adjust x and y to wrap around the array
          position = [x % this._size, y % this._size];
          if (this.isTileEmpty(position[0], position[1])) {
            return position;
          }
        }
      }
      return null;
  }



  public getCenteredAvailablePosition(x: number, y: number, hw: number, hh: number, initialPopulation : number): [number, number] {
    // Generate a position until it corresponds to an empty tile
    let position: [number, number];
    let hw2 : number = hw;
    let hh2 : number = hh;
    // if population doesn't fit inside the spawn area, make area bigger
    // note: won't work well if rectangle is partially outside the canvas?
    if (hw2 * hh2 * 4 < initialPopulation * 1.3) {
        hw2 = Math.sqrt(initialPopulation * hw2 / hh2);
        hh2 = Math.sqrt(initialPopulation * hh2 / hw2);
    }
    let warning = initialPopulation * 1.5; // basic infinite loop prevention
    do {
      if (warning-- == 0) {
        console.warn("getCenteredAvailablePositionDeepCheck -- warning == 0", hw2, hh2, initialPopulation);
        hw2 *= 1.3;
        hh2 *= 1.3;
        warning = initialPopulation * 1.5;
      }
      position = [
        Math.floor(x + (random() * 2 - 1) * hw2),
        Math.floor(y + (random() * 2 - 1) * hh2),
      ];
      position = this.clamp(position[0], position[1]);
      //console.log("warning: ", warning, "position ", position);
    } while (!this.isTileEmpty(position[0], position[1]));

    return position;
  }



  // a random free cell among the 8 around (x, y), or null if there is none; free for a creature
  // of a kind if animal is given (see hasRoom). Every free cell has the
  // same probability, as with taking the first free cell of a shuffled list, but with one draw
  // (none when there are 0 or 1 free cells) and no new arrays
  public getNearByAvailablePosition(x: number, y: number, animal?: boolean): [number, number] | null {
    let count = 0;
    for (let i = 0; i < 8; i++) {
      const newX = x + neighbours8X[i];
      const newY = y + neighbours8Y[i];
      if (newX >= 0 && newX < this._size && newY >= 0 && newY < this._size && this.hasRoom(newX, newY, animal)) {
        freeNeighbours[count++] = i;
      }
    }
    if (count === 0) return null;
    const i = freeNeighbours[count === 1 ? 0 : randomInt(count)];
    return [x + neighbours8X[i], y + neighbours8Y[i]];
  }

  // a random free cell at the greatest distance from (x, y), up to maxDistance, that has one, or
  // null if there is none. The distance is in steps of the 8 neighbours (the cells at distance d form
  // the square ring of side 2d + 1). Distance 1 is getNearByAvailablePosition, so a maxDistance of 1
  // repeats the old choices. Obstacles between the parent and the cell do not matter
  public getFarthestAvailablePosition(x: number, y: number, maxDistance: number, animal?: boolean): [number, number] | null {
    for (let d = Math.floor(maxDistance); d >= 2; d--) {
      const position = this.getAvailablePositionAtDistance(x, y, d, animal);
      if (position) return position;
    }
    return this.getNearByAvailablePosition(x, y, animal);
  }

  // a random free cell of the ring at distance d (>= 2) from (x, y), or null
  private getAvailablePositionAtDistance(x: number, y: number, d: number, animal?: boolean): [number, number] | null {
    if (freeRing.length < 8 * d) freeRing = new Int32Array(8 * d);
    let count = 0;
    const add = (cx: number, cy: number) => {
      if (cx >= 0 && cx < this._size && cy >= 0 && cy < this._size && this.hasRoom(cx, cy, animal)) {
        freeRing[count++] = cy * this._size + cx;
      }
    };
    for (let dx = -d; dx <= d; dx++) {
      add(x + dx, y - d);
      add(x + dx, y + d);
    }
    for (let dy = -d + 1; dy <= d - 1; dy++) {
      add(x - d, y + dy);
      add(x + d, y + dy);
    }
    if (count === 0) return null;
    const index = freeRing[count === 1 ? 0 : randomInt(count)];
    return [index % this._size, Math.floor(index / this._size)];
  }

 
public debugPrintGridCreatures(maxColumns = 10) {
  let grid : string = "";
  for (let y=0; y < Math.min(this._grid.length, maxColumns); y++) {
    let row : string = "";
    for (let x=0; x < Math.min(this._grid.length, maxColumns); x++) {
      const cell = this.cell(x,y);
      row += cell.animal ? "o" : cell.plant ? "p" : (cell.isSolid ? "x" : ".");
    } 
    grid += row.concat("\n") ;
  }
  console.log(grid);

}

public debugGetGridWater() : number {
  let accumWater = 0;
  for (let y=0; y < this._grid.length; y++) {
    let row : string = "";
    for (let x=0; x < this._grid.length; x++) {
      accumWater += this.cell(x,y).water;
    } 
  }
  return accumWater;
}

public debugPrintWater(maxColumns=10) {
  let grid : string = "";
  for (let y=0; y < Math.min(this._grid.length, maxColumns); y++) {
    let row : string = "";
    for (let x=0; x < Math.min(this._grid.length, maxColumns); x++) {
      const cell = this.cell(x,y);
      row += cell.water.toFixed(1);
      row += " ";
    } 
    grid += row.concat("\n") ;
  }
  console.log(grid);
}

public debugPrintCreatures(generations : WorldGenerations, maxColumns = 10) {
  let grid : string = "";
  for (let y=0; y < Math.min(this._grid.length, maxColumns); y++) {
    let row : string = "";
    for (let x=0; x < Math.min(this._grid.length, maxColumns); x++) {
      const cell = this.cell(x,y);
      for (const creature of [cell.plant, cell.animal]) {
        if (creature) row += x.toString() + ", " + y.toString() + ": " + creature.genus +"\n";
        //row += geneArrayToString(generations, cell.creature.brain.genome.genes);   
      }
     } 
    grid += row;
  }
  console.log(grid);

}

public creatureCount() : number {
  return this._grid.map(row => 
    row.reduce((count, cell) => count + (cell.plant != null ? 1 : 0) + (cell.animal != null ? 1 : 0), 0) // Contar en cada fila
  ).reduce((total, current) => total + current, 0); // Sumar todos los conteos de las filas
}



}