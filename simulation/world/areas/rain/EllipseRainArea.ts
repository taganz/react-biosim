import EllipseObject from "../../objects/EllipseObject";
import RainAreaMixin from "./RainArea";

export default class EllipseRainArea extends RainAreaMixin(EllipseObject) {
  name = "EllipseRainArea";

  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    relative: boolean = true,
    public rain: number = 1
  ) {
    super(x, y, width, height, relative);
  }

  clone() {
    return new EllipseRainArea(
      this.x,
      this.y,
      this.width,
      this.height,
      this.relative,
      this.rain
    );
  }
}
