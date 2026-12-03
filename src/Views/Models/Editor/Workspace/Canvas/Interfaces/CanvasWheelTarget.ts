import type { Point } from "@/Domain/Geometry/Interfaces/Point";

export interface CanvasWheelTarget
{
  zoomAt(anchor: Point, factor: number): void;
  panBy(delta: Point): void;
  zoomsOnPlainWheel(): boolean;
  origin(): Point;
}
