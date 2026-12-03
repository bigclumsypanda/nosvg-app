import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import type { AxisSnap } from "./Interfaces/AxisSnap";
import type { AxisSpan } from "./Interfaces/AxisSpan";
import type { RowGap } from "./Interfaces/RowGap";
import type { SnapGuide } from "./Interfaces/SnapGuide";
import type { SnapTarget } from "./Interfaces/SnapTarget";

export class FrameGapSnap
{
  static snap(proposed: FrameRect, others: readonly SnapTarget[], input: { readonly axis: "x" | "y"; readonly threshold: number }): AxisSnap | null
  {
    const dragged = FrameGapSnap.span(proposed, input.axis);

    const row = others
      .map((target) => FrameGapSnap.span(target.rect, input.axis))
      .filter((span) => FrameGapSnap.sharesRow(span, dragged))
      .sort((left, right) => left.start - right.start);

    if (row.length === 0) {
      return null;
    }

    const size = dragged.end - dragged.start;

    const candidates = [
      ...FrameGapSnap.centeredCandidates(row, size, input.axis),
      ...FrameGapSnap.repeatedGapCandidates(row, size, input.axis),
    ];

    let best: AxisSnap | null = null;

    for (const candidate of candidates) {
      const delta = candidate.start - dragged.start;

      if (Math.abs(delta) > input.threshold) {
        continue;
      }

      if (best === null || Math.abs(delta) < Math.abs(best.delta)) {
        best = { delta, guides: candidate.guides };
      }
    }

    return best;
  }

  private static centeredCandidates(row: readonly AxisSpan[], size: number, axis: "x" | "y"): { readonly start: number; readonly guides: readonly SnapGuide[] }[]
  {
    return FrameGapSnap.rowGaps(row)
      .filter((gap) => gap.size >= size)
      .map((gap) => {
        const start = gap.before.end + (gap.size - size) / 2;
        const placed = { start, end: start + size, crossStart: gap.before.crossStart, crossEnd: gap.before.crossEnd };

        return {
          start,
          guides: [FrameGapSnap.guide(gap.before, placed, axis), FrameGapSnap.guide(placed, gap.after, axis)],
        };
      });
  }

  private static repeatedGapCandidates(row: readonly AxisSpan[], size: number, axis: "x" | "y"): { readonly start: number; readonly guides: readonly SnapGuide[] }[]
  {
    const gaps = FrameGapSnap.rowGaps(row);
    const candidates: { readonly start: number; readonly guides: readonly SnapGuide[] }[] = [];

    for (const neighbor of row) {
      for (const gap of gaps) {
        const afterStart = neighbor.end + gap.size;
        const beforeStart = neighbor.start - gap.size - size;
        const after = { start: afterStart, end: afterStart + size, crossStart: neighbor.crossStart, crossEnd: neighbor.crossEnd };
        const before = { start: beforeStart, end: beforeStart + size, crossStart: neighbor.crossStart, crossEnd: neighbor.crossEnd };
        const reference = FrameGapSnap.guide(gap.before, gap.after, axis);

        if (FrameGapSnap.isClear(row, neighbor.end, afterStart)) {
          candidates.push({ start: afterStart, guides: [FrameGapSnap.guide(neighbor, after, axis), reference] });
        }

        if (FrameGapSnap.isClear(row, before.end, neighbor.start)) {
          candidates.push({ start: beforeStart, guides: [FrameGapSnap.guide(before, neighbor, axis), reference] });
        }
      }
    }

    return candidates;
  }

  private static rowGaps(row: readonly AxisSpan[]): readonly RowGap[]
  {
    const gaps: RowGap[] = [];

    for (let index = 1; index < row.length; index += 1) {
      const before = row[index - 1];
      const after = row[index];

      if (before === undefined || after === undefined || after.start <= before.end) {
        continue;
      }

      gaps.push({ before, after, size: after.start - before.end });
    }

    return gaps;
  }

  private static isClear(row: readonly AxisSpan[], from: number, to: number): boolean
  {
    if (to < from) {
      return false;
    }

    return !row.some((span) => span.start < to && span.end > from);
  }

  private static guide(before: AxisSpan, after: AxisSpan, axis: "x" | "y"): SnapGuide
  {
    const crossStart = Math.max(before.crossStart, after.crossStart);
    const crossEnd = Math.min(before.crossEnd, after.crossEnd);
    const cross = crossStart <= crossEnd ? (crossStart + crossEnd) / 2 : (before.crossStart + before.crossEnd) / 2;

    return { kind: "gap", axis, cross, from: before.end, to: after.start, distance: after.start - before.end };
  }

  private static sharesRow(span: AxisSpan, dragged: AxisSpan): boolean
  {
    return span.crossStart < dragged.crossEnd && span.crossEnd > dragged.crossStart;
  }

  private static span(rect: FrameRect, axis: "x" | "y"): AxisSpan
  {
    if (axis === "x") {
      return { start: rect.x, end: rect.x + rect.width, crossStart: rect.y, crossEnd: rect.y + rect.height };
    }

    return { start: rect.y, end: rect.y + rect.height, crossStart: rect.x, crossEnd: rect.x + rect.width };
  }
}
