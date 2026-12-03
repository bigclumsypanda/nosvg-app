import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import { FRAME_SNAP_CONFIG } from "./Config/FrameSnapConfig";
import { FrameGapSnap } from "./FrameGapSnap";
import type { AxisSnap } from "./Interfaces/AxisSnap";
import type { SnapGuide } from "./Interfaces/SnapGuide";
import type { SnapResult } from "./Interfaces/SnapResult";
import type { SnapTarget } from "./Interfaces/SnapTarget";

export class FrameSnapEngine
{
  static snapMove(proposed: FrameRect, others: readonly SnapTarget[], zoom: number): SnapResult
  {
    const threshold = FrameSnapEngine.thresholdWorld(zoom);
    const horizontal = FrameSnapEngine.closer(FrameSnapEngine.alignMove(proposed, others, { axis: "x", threshold }), FrameGapSnap.snap(proposed, others, { axis: "x", threshold }));
    const vertical = FrameSnapEngine.closer(FrameSnapEngine.alignMove(proposed, others, { axis: "y", threshold }), FrameGapSnap.snap(proposed, others, { axis: "y", threshold }));
    const dx = horizontal?.delta ?? 0;
    const dy = vertical?.delta ?? 0;
    const rect: FrameRect = dx === 0 && dy === 0 ? proposed : { ...proposed, x: proposed.x + dx, y: proposed.y + dy };

    return { rect, dx, dy, guides: FrameSnapEngine.settledGuides(rect, others, [horizontal, vertical]) };
  }

  static snapResize(proposed: FrameRect, input: { readonly edge: string; readonly minSize: number }, others: readonly SnapTarget[], zoom: number): SnapResult
  {
    const threshold = FrameSnapEngine.thresholdWorld(zoom);
    let rect = proposed;
    let dx = 0;
    let dy = 0;
    const guides: SnapGuide[] = [];
    const movesLeft = input.edge.includes("left");
    const movesRight = input.edge.includes("right");
    const movesTop = input.edge.includes("top");
    const movesBottom = input.edge.includes("bottom");

    if (movesLeft || movesRight) {
      const snap = FrameSnapEngine.bestAlignment([movesLeft ? rect.x : rect.x + rect.width], FrameSnapEngine.anchors(others, "x"), threshold);
      const width = rect.width + (movesLeft ? -1 : 1) * (snap?.delta ?? 0);

      if (snap !== null && width >= input.minSize) {
        rect = movesLeft ? { ...rect, x: rect.x + snap.delta, width } : { ...rect, width };
        dx = snap.delta;
        guides.push(...FrameSnapEngine.alignGuides(rect, others, { axis: "x", position: snap.position }));
      }
    }

    if (movesTop || movesBottom) {
      const snap = FrameSnapEngine.bestAlignment([movesTop ? rect.y : rect.y + rect.height], FrameSnapEngine.anchors(others, "y"), threshold);
      const height = rect.height + (movesTop ? -1 : 1) * (snap?.delta ?? 0);

      if (snap !== null && height >= input.minSize) {
        rect = movesTop ? { ...rect, y: rect.y + snap.delta, height } : { ...rect, height };
        dy = snap.delta;
        guides.push(...FrameSnapEngine.alignGuides(rect, others, { axis: "y", position: snap.position }));
      }
    }

    return { rect, dx, dy, guides };
  }

  static thresholdWorld(zoom: number): number
  {
    const safeZoom = zoom > 0 ? zoom : 1;

    return FRAME_SNAP_CONFIG.screenThresholdPx / safeZoom;
  }

  private static alignMove(proposed: FrameRect, others: readonly SnapTarget[], input: { readonly axis: "x" | "y"; readonly threshold: number }): AxisSnap | null
  {
    const snap = FrameSnapEngine.bestAlignment(FrameSnapEngine.edgesOf(proposed, input.axis), FrameSnapEngine.anchors(others, input.axis), input.threshold);

    if (snap === null) {
      return null;
    }

    return { delta: snap.delta, guides: [{ kind: "align", axis: input.axis, position: snap.position, from: 0, to: 0 }] };
  }

  private static settledGuides(rect: FrameRect, others: readonly SnapTarget[], snaps: readonly (AxisSnap | null)[]): readonly SnapGuide[]
  {
    const guides: SnapGuide[] = [];

    for (const snap of snaps) {
      for (const guide of snap?.guides ?? []) {
        if (guide.kind === "gap") {
          guides.push(guide);
          continue;
        }

        guides.push(...FrameSnapEngine.alignGuides(rect, others, { axis: guide.axis, position: guide.position }));
      }
    }

    return guides;
  }

  private static closer(align: AxisSnap | null, gap: AxisSnap | null): AxisSnap | null
  {
    if (align === null || gap === null) {
      return align ?? gap;
    }

    return Math.abs(gap.delta) + FRAME_SNAP_CONFIG.alignPreferenceWorld < Math.abs(align.delta) ? gap : align;
  }

  private static bestAlignment(dragged: readonly number[], targets: readonly number[], threshold: number): { readonly delta: number; readonly position: number } | null
  {
    let best: { readonly delta: number; readonly position: number } | null = null;

    for (const from of dragged) {
      for (const to of targets) {
        const delta = to - from;
        const isCloser = best === null || Math.abs(delta) < Math.abs(best.delta);

        if (Math.abs(delta) <= threshold && isCloser) {
          best = { delta, position: to };
        }
      }
    }

    return best;
  }

  private static anchors(others: readonly SnapTarget[], axis: "x" | "y"): readonly number[]
  {
    return others.flatMap((target) => FrameSnapEngine.edgesOf(target.rect, axis));
  }

  private static edgesOf(rect: FrameRect, axis: "x" | "y"): readonly number[]
  {
    if (axis === "x") {
      return [rect.x, rect.x + rect.width / 2, rect.x + rect.width];
    }

    return [rect.y, rect.y + rect.height / 2, rect.y + rect.height];
  }

  private static alignGuides(rect: FrameRect, others: readonly SnapTarget[], line: { readonly axis: "x" | "y"; readonly position: number }): readonly SnapGuide[]
  {
    const guides: SnapGuide[] = [];
    const padding = FRAME_SNAP_CONFIG.guideSpanPadding;

    for (const target of others) {
      const touchesLine = FrameSnapEngine.edgesOf(target.rect, line.axis).some((edge) => Math.abs(edge - line.position) <= FRAME_SNAP_CONFIG.guideEpsilon);

      if (!touchesLine) {
        continue;
      }

      if (line.axis === "x") {
        guides.push({
          kind: "align",
          axis: "x",
          position: line.position,
          from: Math.min(rect.y, target.rect.y) - padding,
          to: Math.max(rect.y + rect.height, target.rect.y + target.rect.height) + padding,
        });
      } else {
        guides.push({
          kind: "align",
          axis: "y",
          position: line.position,
          from: Math.min(rect.x, target.rect.x) - padding,
          to: Math.max(rect.x + rect.width, target.rect.x + target.rect.width) + padding,
        });
      }

      if (guides.length >= FRAME_SNAP_CONFIG.maxGuides) {
        break;
      }
    }

    return guides;
  }
}
