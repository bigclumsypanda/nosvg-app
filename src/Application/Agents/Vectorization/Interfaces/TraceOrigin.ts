import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";

export interface TraceOrigin
{
  readonly frameId: string;
  readonly parentId: string;
  readonly imageToFrame: Matrix2D;
  readonly viewport: { readonly x: number; readonly y: number; readonly width: number | null; readonly height: number | null };
  readonly aspect: string;
}
