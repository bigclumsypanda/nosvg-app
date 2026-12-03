import type { DrawingToolSettings } from "./DrawingToolSettings";

export interface DrawingBrush extends DrawingToolSettings
{
  readonly color: string;
}
