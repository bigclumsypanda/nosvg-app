import type { StrokeCap } from "../Types/StrokeCap";

export interface DrawingToolSettings
{
  readonly width: number;
  readonly opacity: number;
  readonly softness: number;
  readonly dash: number;
  readonly radius: number;
  readonly smoothing: number;
  readonly filled: boolean;
  readonly cap: StrokeCap;
  readonly fontId: string;
}
