import type { ViewBox } from "./ViewBox";

export interface CanvasPrefs
{
  viewBox: ViewBox;
  width: number;
  height: number;
  preserveAspectRatio: string;
  units: string;
}
