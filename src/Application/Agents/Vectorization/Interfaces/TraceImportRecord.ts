import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";

export interface TraceImportRecord
{
  readonly frameId: string;
  readonly layerId: string;
  readonly regionLayers: Readonly<Record<string, string>>;
  readonly sourceToFrame: Matrix2D;
  readonly ssim?: number;
  readonly best?: number;
  readonly restored?: true;
}
