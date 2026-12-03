import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { FrameSpace } from "./Interfaces/FrameSpace";

export class FrameLocalSpace
{
  static of(frame: Frame): FrameSpace
  {
    return { rect: frame.rect, viewBox: frame.content.manifest.canvas.viewBox };
  }

  static scale(space: FrameSpace): Point
  {
    const x = space.viewBox.width > 0 ? space.rect.width / space.viewBox.width : 1;
    const y = space.viewBox.height > 0 ? space.rect.height / space.viewBox.height : 1;

    return { x, y };
  }

  static toWorldRect(space: FrameSpace, local: Rect): FrameRect
  {
    const scale = FrameLocalSpace.scale(space);

    return {
      x: space.rect.x + (local.x - space.viewBox.minX) * scale.x,
      y: space.rect.y + (local.y - space.viewBox.minY) * scale.y,
      width: local.width * scale.x,
      height: local.height * scale.y,
    };
  }

  static toWorldPoint(space: FrameSpace, local: Point): Point
  {
    const scale = FrameLocalSpace.scale(space);

    return {
      x: space.rect.x + (local.x - space.viewBox.minX) * scale.x,
      y: space.rect.y + (local.y - space.viewBox.minY) * scale.y,
    };
  }

  static toLocalPoint(space: FrameSpace, world: Point): Point
  {
    const scale = FrameLocalSpace.scale(space);

    return {
      x: space.viewBox.minX + (world.x - space.rect.x) / scale.x,
      y: space.viewBox.minY + (world.y - space.rect.y) / scale.y,
    };
  }

  static containsLocalPoint(space: FrameSpace, local: Point): boolean
  {
    const insideX = local.x >= space.viewBox.minX && local.x <= space.viewBox.minX + space.viewBox.width;
    const insideY = local.y >= space.viewBox.minY && local.y <= space.viewBox.minY + space.viewBox.height;

    return insideX && insideY;
  }

  static viewBoxRect(space: FrameSpace | null): Rect
  {
    if (space === null) {
      return { x: 0, y: 0, width: 0, height: 0 };
    }

    return { x: space.viewBox.minX, y: space.viewBox.minY, width: space.viewBox.width, height: space.viewBox.height };
  }

  static toLocalDelta(space: FrameSpace, world: Point): Point
  {
    const scale = FrameLocalSpace.scale(space);

    return { x: world.x / scale.x, y: world.y / scale.y };
  }
}
