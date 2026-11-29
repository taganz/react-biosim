import RectangleObject from "../../objects/RectangleObject";
import RainAreaMixin from "./RainArea";

export default class RectangleRainArea extends RainAreaMixin(RectangleObject) {
  name = "RectangleRainArea";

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
    return new RectangleRainArea(
      this.x,
      this.y,
      this.width,
      this.height,
      this.relative,
      this.rain
    );
  }
}
