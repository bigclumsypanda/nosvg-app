import type { FrameResizeEdge } from "@/Application/Projects/ProjectFiles/Types/FrameResizeEdge";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import { HANDLE_ORDER } from "./Config/PackCanvasHitTestConfig";
import type { CanvasLabelHit } from "./Interfaces/CanvasLabelHit";
import type { HitFrame } from "./Interfaces/HitFrame";

export class PackCanvasHitTest
{
  static frameAt(frames: readonly HitFrame[], activeFrameId: string | null, point: Point): string | null
  {
    const ordered = activeFrameId === null ? [...frames].reverse() : [...frames.filter((frame) => frame.id === activeFrameId), ...frames.filter((frame) => frame.id !== activeFrameId).reverse()];

    for (const frame of ordered) {
      if (PackCanvasHitTest.insideRect(frame.rect, point)) {
        return frame.id;
      }
    }

    return null;
  }

  static labelAt(labels: readonly CanvasLabelHit[], screen: Point): CanvasLabelHit | null
  {
    for (let index = labels.length - 1; index >= 0; index -= 1) {
      const label = labels[index];

      if (label !== undefined && PackCanvasHitTest.insideRect(label, screen)) {
        return label;
      }
    }

    return null;
  }

  static handleAt(rect: FrameRect, point: Point, radiusWorld: number): FrameResizeEdge | null
  {
    for (const edge of HANDLE_ORDER) {
      const anchor = PackCanvasHitTest.edgeAnchor(edge, rect);
      const dx = point.x - anchor.x;
      const dy = point.y - anchor.y;

      if (dx * dx + dy * dy <= radiusWorld * radiusWorld) {
        return edge;
      }
    }

    return null;
  }

  static edgeAnchor(edge: FrameResizeEdge, rect: FrameRect): Point
  {
    switch (edge) {
      case "top-left":
        return { x: rect.x, y: rect.y };

      case "top":
        return { x: rect.x + rect.width / 2, y: rect.y };

      case "top-right":
        return { x: rect.x + rect.width, y: rect.y };

      case "right":
        return { x: rect.x + rect.width, y: rect.y + rect.height / 2 };

      case "bottom-right":
        return { x: rect.x + rect.width, y: rect.y + rect.height };

      case "bottom":
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height };

      case "bottom-left":
        return { x: rect.x, y: rect.y + rect.height };

      case "left":
        return { x: rect.x, y: rect.y + rect.height / 2 };
    }
  }

  static edgeCursor(edge: FrameResizeEdge): string
  {
    switch (edge) {
      case "top-left":
      case "bottom-right":
        return "nwse-resize";

      case "top-right":
      case "bottom-left":
        return "nesw-resize";

      case "left":
      case "right":
        return "ew-resize";

      case "top":
      case "bottom":
        return "ns-resize";
    }
  }

  private static insideRect(rect: FrameRect, point: Point): boolean
  {
    return point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;
  }
}
