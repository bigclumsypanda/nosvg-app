import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import type { AssetExportFormat } from "../Types/AssetExportFormat";

export interface SelectedAssetExportResult
{
  readonly status: "exported" | "cancelled";
  readonly format: AssetExportFormat;
  readonly path: string | null;
  readonly sizeBytes: number | null;
  readonly revision: number;
  readonly layerIds: readonly string[];
  readonly viewBox: ViewBox;
  readonly bounds: Rect | null;
  readonly dimensions: { readonly width: number; readonly height: number } | null;
  readonly warnings: readonly string[];
}
