import RectangleObject from "../../objects/RectangleObject";
import SpawnArea from "./SpawnArea";

export default class RectangleSpawnArea extends SpawnArea(
  RectangleObject
) {

  name = "RectangleSpawnArea";

  /**
   * The number of its spawn zone (1 or more); areas with the same number are one zone. null (areas of
   * files saved before the number) takes a number by drawing order, see spawnZoneNumbers()
   */
  zone: number | null;

  constructor(
    x: number,
    y: number,
    width: number,
    height: number,
    relative: boolean = true,
    zone: number | null = null
  ) {
    super(x, y, width, height, relative);
    this.zone = zone;
  }

  clone() {
    return new RectangleSpawnArea(
      this.x,
      this.y,
      this.width,
      this.height,
      this.relative,
      this.zone
    );
  }
}
