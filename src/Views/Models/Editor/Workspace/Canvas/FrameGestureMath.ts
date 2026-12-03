import { FrameGesturePreview } from "@/Application/Projects/ProjectFiles/Models/FrameGesturePreview";
import { PROJECT_LIMITS } from "@/Domain/Project/Config/ProjectLimits";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import { CanvasGestureModifiers } from "./CanvasGestureModifiers";
import { FrameSnapEngine } from "./FrameSnapEngine";
import type { FrameGestureState } from "./Interfaces/FrameGestureState";
import type { GestureStep } from "./Interfaces/GestureStep";
import type { SnapResult } from "./Interfaces/SnapResult";
import { RectResizeMath } from "./RectResizeMath";

export class FrameGestureMath
{
  static propose(gesture: FrameGestureState, step: GestureStep): SnapResult
  {
    return gesture.edge === null ? FrameGestureMath.move(gesture.startRect, step) : FrameGestureMath.resize(gesture, step);
  }

  static move(startRect: FrameRect, step: GestureStep): SnapResult
  {
    const rounded = CanvasGestureModifiers.roundTravel(step.travel);
    const travel = step.sample.shiftKey ? CanvasGestureModifiers.lockToDominantAxis(rounded) : rounded;
    const raw: FrameRect = { ...startRect, x: startRect.x + travel.dx, y: startRect.y + travel.dy };

    if (CanvasGestureModifiers.snappingSuspended(step.sample)) {
      return { rect: raw, dx: 0, dy: 0, guides: [] };
    }

    const snapped = FrameSnapEngine.snapMove(raw, step.others, step.zoom);

    if (!step.sample.shiftKey) {
      return snapped;
    }

    const movesAlongX = travel.dy === 0;
    const rect = { ...snapped.rect, x: movesAlongX ? snapped.rect.x : raw.x, y: movesAlongX ? raw.y : snapped.rect.y };

    return { ...snapped, rect, guides: snapped.guides.filter((guide) => (guide.axis === "x") === movesAlongX) };
  }

  static resizeRect(input: { readonly startRect: FrameRect; readonly edge: NonNullable<FrameGestureState["edge"]>; readonly minSize: number }, step: GestureStep): SnapResult
  {
    const travel = CanvasGestureModifiers.roundTravel(step.travel);
    const raw = RectResizeMath.resize(input.startRect, { edge: input.edge, dx: travel.dx, dy: travel.dy, minSize: input.minSize, keepAspect: step.sample.shiftKey });

    if (CanvasGestureModifiers.snappingSuspended(step.sample) || step.sample.shiftKey) {
      return { rect: raw, dx: 0, dy: 0, guides: [] };
    }

    return FrameSnapEngine.snapResize(raw, { edge: input.edge, minSize: input.minSize }, step.others, step.zoom);
  }

  static previewLayout(gesture: FrameGestureState, proposed: FrameRect): Readonly<Record<string, FrameRect>>
  {
    let proposal: Readonly<Record<string, FrameRect>> | null | undefined;

    if (gesture.edge === null) {
      proposal = FrameGesturePreview.previewMove(gesture.entries, gesture.frameOrder, gesture.frameId, proposed, { dx: proposed.x - gesture.startRect.x, dy: proposed.y - gesture.startRect.y })?.rects;
    } else {
      proposal = FrameGesturePreview.previewResize(gesture.entries, gesture.frameOrder, gesture.frameId, gesture.startRect, proposed, gesture.edge);
    }

    if (proposal !== undefined && proposal !== null) {
      return proposal;
    }

    const rects: Record<string, FrameRect> = {};

    for (const entry of gesture.entries) {
      rects[entry.id] = entry.id === gesture.frameId ? proposed : entry.rect;
    }

    return rects;
  }

  private static resize(gesture: FrameGestureState, step: GestureStep): SnapResult
  {
    return FrameGestureMath.resizeRect({ startRect: gesture.startRect, edge: gesture.edge ?? "bottom-right", minSize: PROJECT_LIMITS.minFrameSize }, step);
  }
}
