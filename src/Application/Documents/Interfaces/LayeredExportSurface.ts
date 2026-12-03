import type { LayeredExportFormat } from "../Types/LayeredExportFormat";

export interface LayeredExportSurface
{
  readonly nodePath: readonly number[];
  readonly sourceLayerId: string;
  readonly name: string;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly empty: boolean;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly bytes: Uint8Array;
  readonly encoding: "png" | "rgba8";
}

export function layeredSurfaceEncodingFor(format: LayeredExportFormat): "png" | "rgba8"
{
  return format === "ora" ? "png" : "rgba8";
}
