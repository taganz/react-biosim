import EllipseObject from "../../objects/EllipseObject";
import RadiationAreaMixin from "./RadiationArea";

export default class EllipseRadiationArea extends RadiationAreaMixin(EllipseObject) {
  name = "EllipseRadiationArea";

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
    return new EllipseRadiationArea(
      this.x,
      this.y,
      this.width,
      this.height,
      this.relative,
      this.radiation
    );
  }
}
