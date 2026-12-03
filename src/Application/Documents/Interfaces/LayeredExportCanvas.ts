import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";

export interface LayeredExportCanvas
{
  readonly width: number;
  readonly height: number;
  readonly viewBox: ViewBox;
  readonly scaleX: number;
  readonly scaleY: number;
}
