import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";

import type { TraceOrigin } from "../Interfaces/TraceOrigin";

export class TraceSourcePlacement
{
  static sourceToFrame(origin: TraceOrigin, width: number, height: number): Matrix2D
  {
    const { x, y } = origin.viewport;
    const boxWidth = origin.viewport.width ?? width;
    const boxHeight = origin.viewport.height ?? height;
    const scaleX = boxWidth / Math.max(width, Number.EPSILON);
    const scaleY = boxHeight / Math.max(height, Number.EPSILON);
    const [align = "xMidYMid", mode = "meet"] = origin.aspect.trim().split(/\s+/u);

    if (align === "none") {
      return AffineMatrix.multiply(origin.imageToFrame, { a: scaleX, b: 0, c: 0, d: scaleY, e: x, f: y });
    }

    const scale = mode === "slice" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
    const offsetX = x + (boxWidth - width * scale) * TraceSourcePlacement.share(align.slice(0, 4));
    const offsetY = y + (boxHeight - height * scale) * TraceSourcePlacement.share(align.slice(4));

    return AffineMatrix.multiply(origin.imageToFrame, { a: scale, b: 0, c: 0, d: scale, e: offsetX, f: offsetY });
  }

  private static share(part: string): number
  {
    if (part.endsWith("Min")) {
      return 0;
    }

    return part.endsWith("Max") ? 1 : 0.5;
  }
}
