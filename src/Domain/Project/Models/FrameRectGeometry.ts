import type { FrameRect } from "../Interfaces/FrameRect";

export class FrameRectGeometry
{
  static expanded(rect: FrameRect, gap: number): FrameRect
  {
    const half = gap / 2;

    return {
      x: rect.x - half,
      y: rect.y - half,
      width: rect.width + gap,
      height: rect.height + gap,
    };
  }

  static intersects(first: FrameRect, second: FrameRect): boolean
  {
    if (first.width <= 0 || first.height <= 0 || second.width <= 0 || second.height <= 0) {
      return false;
    }

    const firstRight = first.x + first.width;
    const firstBottom = first.y + first.height;
    const secondRight = second.x + second.width;
    const secondBottom = second.y + second.height;

    if (firstRight <= second.x || secondRight <= first.x) {
      return false;
    }

    if (firstBottom <= second.y || secondBottom <= first.y) {
      return false;
    }

    return true;
  }

  static overlapsWithGap(first: FrameRect, second: FrameRect, gap: number): boolean
  {
    return FrameRectGeometry.intersects(FrameRectGeometry.expanded(first, gap), FrameRectGeometry.expanded(second, gap));
  }

  static translated(rect: FrameRect, dx: number, dy: number): FrameRect
  {
    return { x: rect.x + dx, y: rect.y + dy, width: rect.width, height: rect.height };
  }

  static same(first: FrameRect, second: FrameRect): boolean
  {
    return first.x === second.x && first.y === second.y && first.width === second.width && first.height === second.height;
  }
}
