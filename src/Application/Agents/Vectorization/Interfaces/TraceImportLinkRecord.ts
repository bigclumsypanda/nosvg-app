import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";

export interface TraceImportLinkRecord
{
  readonly layerId: string;
  readonly source: string;
  // Earlier builds wrote other profiles; their regions are not an outline trace's, so never match them by region.
  readonly profile: string;
  readonly width: number;
  readonly height: number;
  readonly sourceToFrame: Matrix2D;
}
