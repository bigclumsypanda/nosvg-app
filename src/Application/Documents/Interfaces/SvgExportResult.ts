import type { SvgExportCanvas } from "./SvgExportCanvas";

export interface SvgExportResult
{
  readonly status: "exported" | "cancelled";
  readonly path: string | null;
  readonly sizeBytes: number | null;
  readonly revision: number;
  readonly dimensions: { readonly width: number; readonly height: number };
  readonly canvas: SvgExportCanvas;
  readonly warnings: readonly string[];
}
