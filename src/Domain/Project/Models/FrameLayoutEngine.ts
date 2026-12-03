import { FRAME_LAYOUT_CONFIG } from "../Config/FrameLayoutConfig";
import { PROJECT_LIMITS } from "../Config/ProjectLimits";
import type { FrameLayoutRequest } from "../Interfaces/FrameLayoutRequest";
import type { FrameLayoutResult } from "../Interfaces/FrameLayoutResult";
import type { FramePushVector } from "../Interfaces/FramePushVector";
import type { FrameRect } from "../Interfaces/FrameRect";
import type { FrameId } from "../Types/FrameId";
import type { FramePushAxis } from "../Types/FramePushAxis";
import { FrameRectGeometry } from "./FrameRectGeometry";
import { FrameRectValidator } from "./FrameRectValidator";

export class FrameLayoutEngine
{
  static resolve(request: FrameLayoutRequest): FrameLayoutResult
  {
    const gap = FRAME_LAYOUT_CONFIG.gap;
    const validationError = FrameLayoutEngine.validateRequest(request);

    if (validationError !== null) {
      return { ok: false, reason: validationError };
    }

    const axis = FrameLayoutEngine.preferredAxis(request.push);
    const original = new Map<string, FrameRect>();
    const proposed = new Map<string, FrameRect>();

    for (const entry of request.entries) {
      original.set(entry.id, entry.rect);
      proposed.set(entry.id, { ...entry.rect });
    }

    proposed.set(request.initiatingId, { ...request.proposedRect });

    const order = FrameLayoutEngine.stableOrder(request.frameOrder, request.initiatingId);
    const queue: string[] = [request.initiatingId];
    let operations = 0;

    while (queue.length > 0) {
      const currentId = queue.shift() as string;
      const currentRect = proposed.get(currentId);

      if (currentRect === undefined) {
        continue;
      }

      for (const otherId of order) {
        if (otherId === currentId) {
          continue;
        }

        const otherRect = proposed.get(otherId);

        if (otherRect === undefined) {
          continue;
        }

        if (!FrameRectGeometry.overlapsWithGap(currentRect, otherRect, gap)) {
          continue;
        }

        const moved = FrameLayoutEngine.pushedRect(currentRect, otherRect, axis);

        if (moved === null) {
          return { ok: false, reason: "push target is out of range" };
        }

        proposed.set(otherId, moved);
        queue.push(otherId);
        operations += 1;

        if (operations > FRAME_LAYOUT_CONFIG.maxPushOperations) {
          return { ok: false, reason: "push chain exceeds the operation cap" };
        }
      }
    }

    if (!FrameLayoutEngine.satisfiesInvariant(proposed, gap)) {
      return { ok: false, reason: "layout still overlaps after resolution" };
    }

    const rects: Record<string, FrameRect> = {};
    const movedIds: FrameId[] = [];

    for (const [id, rect] of proposed) {
      rects[id] = rect;
      const before = original.get(id);

      if (before === undefined || !FrameRectGeometry.same(before, rect)) {
        movedIds.push(id as FrameId);
      }
    }

    movedIds.sort();

    return { ok: true, proposal: { rects, movedIds }, pushedCount: operations };
  }

  static preferredAxis(push: FramePushVector): { readonly axis: FramePushAxis; readonly direction: 1 | -1 }
  {
    if (push.dx === 0 && push.dy === 0) {
      return { axis: "x", direction: 1 };
    }

    if (Math.abs(push.dx) >= Math.abs(push.dy)) {
      return { axis: "x", direction: push.dx > 0 ? 1 : -1 };
    }

    return { axis: "y", direction: push.dy > 0 ? 1 : -1 };
  }

  private static stableOrder(frameOrder: readonly FrameId[], initiatingId: FrameId): readonly string[]
  {
    const order = frameOrder.map((id) => id as string);
    const initiating = initiatingId as string;

    if (order.includes(initiating)) {
      return order;
    }

    return [initiating, ...order];
  }

  private static pushedRect(current: FrameRect, other: FrameRect, axis: { readonly axis: FramePushAxis; readonly direction: 1 | -1 }): FrameRect | null
  {
    const gap = FRAME_LAYOUT_CONFIG.gap;
    let next: FrameRect;

    if (axis.axis === "x") {
      const x = axis.direction > 0 ? current.x + current.width + gap : current.x - gap - other.width;
      next = { x, y: other.y, width: other.width, height: other.height };
    } else {
      const y = axis.direction > 0 ? current.y + current.height + gap : current.y - gap - other.height;
      next = { x: other.x, y, width: other.width, height: other.height };
    }

    if (!Number.isFinite(next.x) || !Number.isFinite(next.y)) {
      return null;
    }

    if (Math.abs(next.x) > PROJECT_LIMITS.maxFrameCoord || Math.abs(next.y) > PROJECT_LIMITS.maxFrameCoord) {
      return null;
    }

    return next;
  }

  private static validateRequest(request: FrameLayoutRequest): string | null
  {
    if (!Number.isFinite(request.push.dx) || !Number.isFinite(request.push.dy)) {
      return "push vector must be finite numbers";
    }

    const issues = FrameRectValidator.validate(request.proposedRect);

    if (issues.length > 0) {
      return `invalid proposed rect: ${issues.join("; ")}`;
    }

    for (const entry of request.entries) {
      if (!Number.isFinite(entry.rect.x) || !Number.isFinite(entry.rect.y) || !Number.isFinite(entry.rect.width) || !Number.isFinite(entry.rect.height)) {
        return `frame '${entry.id}' has non-finite geometry`;
      }
    }

    return null;
  }

  private static satisfiesInvariant(proposed: ReadonlyMap<string, FrameRect>, gap: number): boolean
  {
    const rects = [...proposed.values()];

    for (let outer = 0; outer < rects.length; outer += 1) {
      const first = rects[outer] as FrameRect;

      for (let inner = outer + 1; inner < rects.length; inner += 1) {
        const second = rects[inner] as FrameRect;

        if (FrameRectGeometry.overlapsWithGap(first, second, gap)) {
          return false;
        }
      }
    }

    return true;
  }
}
