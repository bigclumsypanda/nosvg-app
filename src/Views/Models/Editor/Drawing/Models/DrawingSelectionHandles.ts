import { EditMatrices } from "@/Domain/Editing/Models/EditMatrices";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import { DRAWING_HANDLE_STYLE } from "../Config/DrawingHandleStyle";
import { DRAWING_SCALE_HANDLES } from "../Config/DrawingScaleHandles";
import type { DrawingHandle } from "../Types/DrawingHandle";

export class DrawingSelectionHandles
{
  static positions(bounds: Rect, pixel: number): ReadonlyMap<DrawingHandle, Point>
  {
    const { x, y, width, height } = bounds;
    const middleX = x + width / 2;
    const middleY = y + height / 2;

    return new Map<DrawingHandle, Point>([
      ["nw", { x, y }],
      ["n", { x: middleX, y }],
      ["ne", { x: x + width, y }],
      ["e", { x: x + width, y: middleY }],
      ["se", { x: x + width, y: y + height }],
      ["s", { x: middleX, y: y + height }],
      ["sw", { x, y: y + height }],
      ["w", { x, y: middleY }],
      ["rotate", { x: middleX, y: y - DRAWING_HANDLE_STYLE.rotateOffsetPx * pixel }],
    ]);
  }

  static hit(bounds: Rect, point: Point, pixel: number): DrawingHandle | null
  {
    const reach = DRAWING_HANDLE_STYLE.hitRadiusPx * pixel;

    for (const [handle, position] of DrawingSelectionHandles.positions(bounds, pixel)) {
      if (Math.hypot(point.x - position.x, point.y - position.y) <= reach) {
        return handle;
      }
    }

    return null;
  }

  static isScale(handle: DrawingHandle): boolean
  {
    return DRAWING_SCALE_HANDLES.includes(handle);
  }

  static drag(input: { readonly handle: DrawingHandle; readonly bounds: Rect; readonly start: Point; readonly current: Point; readonly proportional: boolean; readonly fromCenter: boolean }): Matrix2D
  {
    const center = { x: input.bounds.x + input.bounds.width / 2, y: input.bounds.y + input.bounds.height / 2 };

    if (input.handle === "rotate") {
      const from = Math.atan2(input.start.y - center.y, input.start.x - center.x);
      const to = Math.atan2(input.current.y - center.y, input.current.x - center.x);
      const degrees = ((to - from) * 180) / Math.PI;

      return EditMatrices.rotateAround(input.proportional ? Math.round(degrees / 15) * 15 : degrees, center);
    }

    return DrawingSelectionHandles.scale(input, center);
  }

  private static scale(
    input: { readonly handle: DrawingHandle; readonly bounds: Rect; readonly start: Point; readonly current: Point; readonly proportional: boolean; readonly fromCenter: boolean },
    center: Point,
  ): Matrix2D
  {
    const { bounds, handle } = input;
    const horizontal = DrawingSelectionHandles.direction(handle, "e", "w");
    const vertical = DrawingSelectionHandles.direction(handle, "s", "n");
    const pivot = input.fromCenter ? center : { x: horizontal === 1 ? bounds.x : bounds.x + bounds.width, y: vertical === 1 ? bounds.y : bounds.y + bounds.height };
    const spanX = input.fromCenter ? bounds.width / 2 : bounds.width;
    const spanY = input.fromCenter ? bounds.height / 2 : bounds.height;
    const dx = (input.current.x - input.start.x) * horizontal;
    const dy = (input.current.y - input.start.y) * vertical;
    let scaleX = horizontal === 0 || spanX === 0 ? 1 : (spanX + dx) / spanX;
    let scaleY = vertical === 0 || spanY === 0 ? 1 : (spanY + dy) / spanY;
    const corner = horizontal !== 0 && vertical !== 0;

    if (input.proportional && corner) {
      const uniform = Math.abs(scaleX) > Math.abs(scaleY) ? scaleX : scaleY;
      scaleX = uniform;
      scaleY = uniform;
    }

    return EditMatrices.scaleAround({ x: DrawingSelectionHandles.safe(scaleX), y: DrawingSelectionHandles.safe(scaleY) }, pivot);
  }

  private static direction(handle: DrawingHandle, positive: string, negative: string): number
  {
    if (handle.includes(positive)) {
      return 1;
    }

    return handle.includes(negative) ? -1 : 0;
  }

  private static safe(scale: number): number
  {
    return Math.abs(scale) < 0.001 ? 0.001 : scale;
  }
}
