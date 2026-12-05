import RectangleObject from "../../objects/RectangleObject";
import RadiationAreaMixin from "./RadiationArea";

export default class RectangleRadiationArea extends RadiationAreaMixin(RectangleObject) {
  name = "RectangleRadiationArea";

  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    relative: boolean = true,
    public radiation: number = 1
  ) {
    super(x, y, width, height, relative);
  }

  clone() {
    return new RectangleRadiationArea(
      this.x,
      this.y,
      this.width,
      this.height,
      this.relative,
      this.radiation
    );
  }
}
