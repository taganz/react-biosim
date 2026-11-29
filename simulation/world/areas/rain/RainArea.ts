import { CONSTANTS_DEFAULT } from "@/simulation/constantsDefault";
import WorldObject from "../../objects/WorldObject";

type WorldObjectType = new (...args: any[]) => WorldObject;

/** An area where it rains when the rain type is rainTypeZones. See docs/model/world.md */
export interface RainArea extends WorldObject {
  /** weight of the area in the share of the rain; overlapping areas add up, below 0 counts as 0 */
  rain: number;
}

export default function RainAreaMixin<TBase extends WorldObjectType>(
  Base: TBase
) {
  return class RainAreaMixin extends Base implements WorldObject, RainArea {
    rain: number = 1;
    areaType = 1;
    color = CONSTANTS_DEFAULT.colors.rain;
  };
}
