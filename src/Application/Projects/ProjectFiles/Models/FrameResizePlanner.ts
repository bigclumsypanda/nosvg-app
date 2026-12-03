import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import { FrameLayoutEngine } from "@/Domain/Project/Models/FrameLayoutEngine";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

import type { FrameResizeEdge } from "../Types/FrameResizeEdge";

export class FrameResizePlanner
{
  static plan(
    entries: readonly { readonly id: FrameId; readonly rect: FrameRect }[],
    frameOrder: readonly FrameId[],
    frameId: FrameId,
    before: FrameRect,
    after: FrameRect,
    edge: FrameResizeEdge,
  ): Readonly<Record<string, FrameRect>> | null
  {
    const single = FrameResizePlanner.edgePush(before, after, edge);

    if (single !== null) {
      const result = FrameLayoutEngine.resolve({ entries, frameOrder, initiatingId: frameId, proposedRect: after, push: single });

      if (result.ok) {
        return result.proposal.rects;
      }
    }

    if (!FrameResizePlanner.isCorner(edge)) {
      return null;
    }

    const xPush = FrameResizePlanner.axisPush(before, after, "x");
    const yPush = FrameResizePlanner.axisPush(before, after, "y");
    const xResult = xPush === null ? null : FrameLayoutEngine.resolve({ entries, frameOrder, initiatingId: frameId, proposedRect: after, push: xPush });
    const yResult = yPush === null ? null : FrameLayoutEngine.resolve({ entries, frameOrder, initiatingId: frameId, proposedRect: after, push: yPush });

    if (xResult !== null && xResult.ok && (yResult === null || !yResult.ok)) {
      return xResult.proposal.rects;
    }

    if (yResult !== null && yResult.ok && (xResult === null || !xResult.ok)) {
      return yResult.proposal.rects;
    }

    if (xResult !== null && xResult.ok && yResult !== null && yResult.ok) {
      const xCost = FrameResizePlanner.proposalCost(entries, xResult.proposal.rects);
      const yCost = FrameResizePlanner.proposalCost(entries, yResult.proposal.rects);

      return xCost <= yCost ? xResult.proposal.rects : yResult.proposal.rects;
    }

    return null;
  }

  private static edgePush(before: FrameRect, after: FrameRect, edge: FrameResizeEdge): { readonly dx: number; readonly dy: number } | null
  {
    switch (edge) {
      case "right":
        return { dx: 1, dy: 0 };

      case "left":
        return { dx: -1, dy: 0 };

      case "top":
        return { dx: 0, dy: -1 };

      case "bottom":
        return { dx: 0, dy: 1 };

      case "top-left":
        return FrameResizePlanner.cornerPush(before, after, -1, -1);

      case "top-right":
        return FrameResizePlanner.cornerPush(before, after, 1, -1);

      case "bottom-left":
        return FrameResizePlanner.cornerPush(before, after, -1, 1);

      case "bottom-right":
        return FrameResizePlanner.cornerPush(before, after, 1, 1);

      default:
        return null;
    }
  }

  private static cornerPush(before: FrameRect, after: FrameRect, xSign: 1 | -1, ySign: 1 | -1): { readonly dx: number; readonly dy: number }
  {
    const xGrowth = after.width - before.width + Math.abs(after.x - before.x);
    const yGrowth = after.height - before.height + Math.abs(after.y - before.y);

    if (xGrowth === yGrowth) {
      return { dx: xSign, dy: 0 };
    }

    return xGrowth < yGrowth ? { dx: xSign, dy: 0 } : { dx: 0, dy: ySign };
  }

  private static axisPush(before: FrameRect, after: FrameRect, axis: "x" | "y"): { readonly dx: number; readonly dy: number } | null
  {
    if (axis === "x") {
      if (after.x !== before.x) {
        return { dx: after.x < before.x ? -1 : 1, dy: 0 };
      }

      return { dx: after.width >= before.width ? 1 : 0, dy: 0 };
    }

    if (after.y !== before.y) {
      return { dx: 0, dy: after.y < before.y ? -1 : 1 };
    }

    return { dx: 0, dy: after.height >= before.height ? 1 : 0 };
  }

  private static isCorner(edge: FrameResizeEdge): boolean
  {
    return edge === "top-left" || edge === "top-right" || edge === "bottom-left" || edge === "bottom-right";
  }

  private static proposalCost(entries: readonly { readonly id: FrameId; readonly rect: FrameRect }[], rects: Readonly<Record<string, FrameRect>>): number
  {
    let cost = 0;

    for (const entry of entries) {
      const moved = rects[entry.id];

      if (moved === undefined) {
        continue;
      }

      cost += Math.abs(moved.x - entry.rect.x) + Math.abs(moved.y - entry.rect.y);
    }

    return cost;
  }
}
