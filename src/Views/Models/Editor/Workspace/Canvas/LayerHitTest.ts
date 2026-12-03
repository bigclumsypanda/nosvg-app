import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { FrameLayerBox } from "./Interfaces/FrameLayerBox";

export class LayerHitTest
{
  static layerAt(boxes: readonly FrameLayerBox[], point: Point, scopeParentId: string | null, covers?: (box: FrameLayerBox) => boolean): FrameLayerBox | null
  {
    const inScope = LayerHitTest.topmost(boxes, point, scopeParentId, covers);

    if (inScope !== null || scopeParentId === null) {
      return inScope;
    }

    return LayerHitTest.topmost(boxes, point, null, covers);
  }

  static scopeOf(boxes: readonly FrameLayerBox[], selectedIds: readonly string[]): string | null
  {
    const parents = new Set(selectedIds.map((id) => boxes.find((box) => box.id === id)?.parentId ?? null));

    return parents.size === 1 ? ([...parents][0] ?? null) : null;
  }

  static unionBounds(boxes: readonly FrameLayerBox[], ids: readonly string[]): FrameRect | null
  {
    const selected = boxes.filter((box) => ids.includes(box.id));

    if (selected.length === 0) {
      return null;
    }

    const left = Math.min(...selected.map((box) => box.bounds.x));
    const top = Math.min(...selected.map((box) => box.bounds.y));
    const right = Math.max(...selected.map((box) => box.bounds.x + box.bounds.width));
    const bottom = Math.max(...selected.map((box) => box.bounds.y + box.bounds.height));

    return { x: left, y: top, width: right - left, height: bottom - top };
  }

  private static topmost(boxes: readonly FrameLayerBox[], point: Point, parentId: string | null, covers?: (box: FrameLayerBox) => boolean): FrameLayerBox | null
  {
    const candidates = boxes.filter((box) => box.visible && box.parentId === parentId && LayerHitTest.contains(box.bounds, point)).reverse();

    if (covers !== undefined) {
      const covering = candidates.find((box) => covers(box));

      if (covering !== undefined) {
        return covering;
      }
    }

    return candidates[0] ?? null;
  }

  private static contains(rect: FrameRect, point: Point): boolean
  {
    return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
  }
}
