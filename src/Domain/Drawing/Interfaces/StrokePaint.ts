import type { StrokeCap } from "../Types/StrokeCap";

export interface StrokePaint
{
  readonly color: string;
  readonly width: number;
  readonly opacity: number;
  readonly fill: string | null;
  readonly cap: StrokeCap;
  readonly softness: number;
  readonly dash: number;
  readonly fontFamily: string | null;
}
