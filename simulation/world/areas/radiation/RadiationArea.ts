import { CONSTANTS_DEFAULT } from "@/simulation/constantsDefault";
import WorldObject from "../../objects/WorldObject";

type WorldObjectType = new (...args: any[]) => WorldObject;

/**
 * An area where the mutation probabilities apply. With radiation areas on the map, the normal
 * radiation of a cell is the sum of the weights of the areas covering it (0 outside them);
 * without any, it is 1 everywhere. See docs/model/world.md
 */
export interface RadiationArea extends WorldObject {
  /** multiplies the mutation probabilities; overlapping areas add up, below 0 counts as 0 */
  radiation: number;
}

export default function RadiationAreaMixin<TBase extends WorldObjectType>(
  Base: TBase
) {
  return class RadiationAreaMixin extends Base implements WorldObject, RadiationArea {
    radiation: number = 1;
    areaType = 3;
    color = CONSTANTS_DEFAULT.colors.radiation;
  };
}
