import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { ContourPaint } from "./ContourPaint";

export interface LayerContourScope
{
  readonly node: SvgElement;
  readonly matrix: Matrix2D;
  readonly paint: ContourPaint;
  readonly clips: readonly Path2D[];
  readonly childWindow: Path2D | null;
}
