import type { LayerContourPart } from "./LayerContourPart";

export interface CanvasOutlines
{
  readonly hover: readonly LayerContourPart[] | null;
  readonly selection: readonly LayerContourPart[] | null;
}
