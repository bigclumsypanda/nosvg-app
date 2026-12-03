import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import type { SnapGuide } from "../Interfaces/SnapGuide";
import type { SnapMatch } from "../Interfaces/SnapMatch";
import type { SnapResult } from "../Interfaces/SnapResult";
import type { SnapAxis } from "../Types/SnapAxis";

export class EditSnapping
{
  static snap(moving: Rect, delta: Point, input: { readonly targets: readonly Rect[]; readonly threshold: number }): SnapResult
  {
    const moved = { ...moving, x: moving.x + delta.x, y: moving.y + delta.y };
    const x = EditSnapping.best(moved, "x", input);
    const y = EditSnapping.best(moved, "y", input);
    const snapped = { ...moved, x: moved.x + (x[0]?.offset ?? 0), y: moved.y + (y[0]?.offset ?? 0) };

    return {
      delta: { x: delta.x + (x[0]?.offset ?? 0), y: delta.y + (y[0]?.offset ?? 0) },
      guides: [...x.map((match) => EditSnapping.guide(snapped, match, "x")), ...y.map((match) => EditSnapping.guide(snapped, match, "y"))],
    };
  }

  private static best(moved: Rect, axis: SnapAxis, input: { readonly targets: readonly Rect[]; readonly threshold: number }): readonly SnapMatch[]
  {
    const own = EditSnapping.lines(moved, axis);
    const matches: SnapMatch[] = [];

    for (const target of input.targets) {
      for (const line of EditSnapping.lines(target, axis)) {
        for (const anchor of own) {
          const offset = line - anchor;

          if (Math.abs(offset) <= input.threshold) {
            matches.push({ offset, line, target });
          }
        }
      }
    }

    const closest = Math.min(...matches.map((match) => Math.abs(match.offset)));

    return matches.filter((match) => Math.abs(Math.abs(match.offset) - closest) < 1e-9);
  }

  private static lines(rect: Rect, axis: SnapAxis): readonly number[]
  {
    return axis === "x" ? [rect.x, rect.x + rect.width / 2, rect.x + rect.width] : [rect.y, rect.y + rect.height / 2, rect.y + rect.height];
  }

  private static guide(moved: Rect, match: SnapMatch, axis: SnapAxis): SnapGuide
  {
    if (axis === "x") {
      const top = Math.min(moved.y, match.target.y);
      const bottom = Math.max(moved.y + moved.height, match.target.y + match.target.height);

      return { from: { x: match.line, y: top }, to: { x: match.line, y: bottom } };
    }

    const left = Math.min(moved.x, match.target.x);
    const right = Math.max(moved.x + moved.width, match.target.x + match.target.width);

    return { from: { x: left, y: match.line }, to: { x: right, y: match.line } };
  }
}
