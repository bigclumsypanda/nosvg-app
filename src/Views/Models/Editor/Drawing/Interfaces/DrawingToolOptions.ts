import type { EraserMode } from "@/Domain/Editing/Types/EraserMode";

export interface DrawingToolOptions
{
  readonly starCorners: number;
  readonly starRatio: number;
  readonly spiralTurns: number;
  readonly eraserMode: EraserMode;
  readonly bezierPolyline: boolean;
  readonly snap: boolean;
}
