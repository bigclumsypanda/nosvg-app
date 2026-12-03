import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import type { DrawingStrokeShape } from "../Types/DrawingStrokeShape";
import type { StrokePaint } from "./StrokePaint";

export interface DrawingStroke
{
  readonly id: string;
  readonly shape: DrawingStrokeShape;
  readonly points: readonly Point[];
  readonly paint: StrokePaint;
  readonly radius: number;
  readonly text: string | null;
  readonly fitTolerance?: number;
  readonly closed?: boolean;
}
