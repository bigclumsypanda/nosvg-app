import type { PngExportRequest } from "./PngExportRequest";
import type { PngExportResult } from "./PngExportResult";
import type { SelectedAssetExportRequest } from "./SelectedAssetExportRequest";
import type { SelectedAssetExportResult } from "./SelectedAssetExportResult";
import type { SvgExportRequest } from "./SvgExportRequest";
import type { SvgExportResult } from "./SvgExportResult";

export interface SvgExportService
{
  exportSvg(request: SvgExportRequest): Promise<SvgExportResult>;
  exportPng(request: PngExportRequest): Promise<PngExportResult>;
  exportSelection(request: SelectedAssetExportRequest): Promise<SelectedAssetExportResult>;
}
