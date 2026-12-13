import Creature from "../../creature/Creature";
import type { ObjectColors } from "./objectColor";

/** An obstacle or area of the map. See docs/model/world.md */
export default interface WorldObject {
  /** Class name; saved in files and used as key in objectFormatters */
  name: string;

  /** Position and size as fractions (0 - 1) of the world size */
  x: number;
  y: number;
  width: number;
  height: number;

  pixels: [number, number][];
  color: string;

  computePixels(worldSize: number): void;
  /** colors: the `colors` constants of the simulation, see objectColor() */
  draw(context: CanvasRenderingContext2D, worldSize: number, colors?: Partial<ObjectColors>): void;
  clone(): WorldObject;

  /** 0 reproduction, 1 rain, 2 spawn; undefined means a solid obstacle */
  areaType?: number;
  /** Spawn areas: the number of their spawn zone, null without one (see spawnZoneNumbers()) */
  zone?: number | null;
  /** Effect on a creature standing in the area (not called at present, see WorldGenerations.step) */
  areaEffectOnCreature?(creature: Creature): void;
}
