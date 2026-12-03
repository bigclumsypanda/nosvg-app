import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import type { DrawingGesturePaint } from "./DrawingGesturePaint";
import type { DrawingModifiers } from "./DrawingModifiers";

export interface DrawingGesture
{
  move(point: Point, modifiers: DrawingModifiers): void;
  end(commit: boolean): void;
  paint(): DrawingGesturePaint;
}
