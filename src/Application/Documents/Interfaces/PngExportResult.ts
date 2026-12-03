export interface PngExportResult
{
  readonly status: "exported" | "cancelled";
  readonly path: string | null;
  readonly sizeBytes: number | null;
  readonly revision: number;
  readonly dimensions: { readonly width: number; readonly height: number };
  readonly warnings: readonly string[];
}
