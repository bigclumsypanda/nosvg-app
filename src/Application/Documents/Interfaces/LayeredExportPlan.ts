import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import type { LayeredExportCanvas } from "./LayeredExportCanvas";
import type { LayeredExportNode } from "./LayeredExportNode";
import type { LayeredExportWarning } from "./LayeredExportWarning";

export interface LayeredExportPlan
{
  readonly revision: number;
  readonly layerIds: readonly string[];
  readonly canvas: LayeredExportCanvas;
  readonly roots: readonly LayeredExportNode[];
  readonly warnings: readonly LayeredExportWarning[];
  readonly viewBox: ViewBox;
  readonly bounds: Rect | null;
  readonly rasterCount: number;
  readonly estimatedMemoryBytes: number;
  readonly compositeFragmentSvg: string;
}
