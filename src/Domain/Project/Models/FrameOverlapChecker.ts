import { FRAME_LAYOUT_CONFIG } from "../Config/FrameLayoutConfig";
import type { FrameLayoutEntry } from "../Interfaces/FrameLayoutRequest";
import type { FrameRect } from "../Interfaces/FrameRect";
import { FrameRectGeometry } from "./FrameRectGeometry";

export class FrameOverlapChecker
{
  static violates(first: FrameRect, second: FrameRect, gap: number = FRAME_LAYOUT_CONFIG.gap): boolean
  {
    return FrameRectGeometry.overlapsWithGap(first, second, gap);
  }

  static satisfies(entries: readonly FrameLayoutEntry[], gap: number = FRAME_LAYOUT_CONFIG.gap): boolean
  {
    for (let outer = 0; outer < entries.length; outer += 1) {
      const first = entries[outer];

      if (first === undefined) {
        continue;
      }

      for (let inner = outer + 1; inner < entries.length; inner += 1) {
        const second = entries[inner];

        if (second === undefined) {
          continue;
        }

        if (FrameRectGeometry.overlapsWithGap(first.rect, second.rect, gap)) {
          return false;
        }
      }
    }

    return true;
  }
}
