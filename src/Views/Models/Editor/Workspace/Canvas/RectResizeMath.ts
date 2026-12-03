import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { RectResizeInput } from "./Interfaces/RectResizeInput";

export class RectResizeMath
{
  static resize(start: FrameRect, input: RectResizeInput): FrameRect
  {
    const movesLeft = input.edge.includes("left");
    const movesRight = input.edge.includes("right");
    const movesTop = input.edge.includes("top");
    const movesBottom = input.edge.includes("bottom");
    let width = start.width + (movesRight ? input.dx : 0) - (movesLeft ? input.dx : 0);
    let height = start.height + (movesBottom ? input.dy : 0) - (movesTop ? input.dy : 0);
    const isCorner = (movesLeft || movesRight) && (movesTop || movesBottom);

    if (input.keepAspect && isCorner && start.width > 0 && start.height > 0) {
      const ratio = start.width / start.height;

      if (Math.abs(width / start.width) >= Math.abs(height / start.height)) {
        height = width / ratio;
      } else {
        width = height * ratio;
      }
    }

    width = Math.max(input.minSize, width);
    height = Math.max(input.minSize, height);

    return {
      x: movesLeft ? start.x + start.width - width : start.x,
      y: movesTop ? start.y + start.height - height : start.y,
      width,
      height,
    };
  }
}
