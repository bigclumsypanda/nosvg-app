import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { AlignmentPlan } from "../Interfaces/AlignmentPlan";
import type { AlignmentRequest } from "../Interfaces/AlignmentRequest";
import type { MeasuredTarget } from "../Interfaces/MeasuredTarget";
import type { Point } from "../Interfaces/Point";
import type { Rect } from "../Interfaces/Rect";
import type { TransformSelectionTarget } from "../Interfaces/TransformSelectionTarget";
import type { AlignmentMode } from "../Types/AlignmentMode";
import type { DistributionAxis } from "../Types/DistributionAxis";
import { BoundsMeasure } from "./BoundsMeasure";
import { TransformManipulation } from "./TransformManipulation";

export class LayerAlignmentPlanner
{
  static plan(tree: SvgTree, request: AlignmentRequest): AlignmentPlan
  {
    if (request.align === undefined && request.distribute === undefined) {
      throw new RangeError("align or distribute is required");
    }

    if (request.targets.some((target) => target.locked)) {
      throw new RangeError("locked layers cannot be aligned");
    }

    const measured: MeasuredTarget[] = [];
    const unmeasuredIds: string[] = [];

    for (const target of request.targets) {
      const bounds = LayerAlignmentPlanner.measure(tree, target);

      if (bounds === null) {
        unmeasuredIds.push(target.id);
        continue;
      }

      measured.push({ target, bounds });
    }

    const deltas = LayerAlignmentPlanner.deltas(measured, request);
    const operations: DocumentOperation[] = [];
    const movedIds: string[] = [];

    for (const entry of measured) {
      const delta = deltas.get(entry.target.id);

      if (delta === undefined || (delta.x === 0 && delta.y === 0)) {
        continue;
      }

      operations.push(...LayerAlignmentPlanner.translate(tree, entry, delta));
      movedIds.push(entry.target.id);
    }

    return { operations, movedIds, unmeasuredIds };
  }

  private static deltas(measured: readonly MeasuredTarget[], request: AlignmentRequest): ReadonlyMap<string, Point>
  {
    const deltas = new Map<string, Point>();

    for (const entry of measured) {
      deltas.set(entry.target.id, LayerAlignmentPlanner.alignDelta(entry.bounds, request.reference, request.align));
    }

    if (request.distribute === undefined) {
      return deltas;
    }

    for (const [id, shift] of LayerAlignmentPlanner.distributeShifts(measured, request.distribute)) {
      const current = deltas.get(id) ?? { x: 0, y: 0 };
      const isHorizontal = request.distribute === "horizontal";
      deltas.set(id, isHorizontal ? { x: shift, y: current.y } : { x: current.x, y: shift });
    }

    return deltas;
  }

  private static alignDelta(bounds: Rect, reference: Rect, align: AlignmentMode | undefined): Point
  {
    switch (align) {
      case "left":
        return { x: reference.x - bounds.x, y: 0 };

      case "right":
        return { x: reference.x + reference.width - (bounds.x + bounds.width), y: 0 };

      case "horizontal-center":
        return { x: reference.x + reference.width / 2 - (bounds.x + bounds.width / 2), y: 0 };

      case "top":
        return { x: 0, y: reference.y - bounds.y };

      case "bottom":
        return { x: 0, y: reference.y + reference.height - (bounds.y + bounds.height) };

      case "vertical-center":
        return { x: 0, y: reference.y + reference.height / 2 - (bounds.y + bounds.height / 2) };

      default:
        return { x: 0, y: 0 };
    }
  }

  private static distributeShifts(measured: readonly MeasuredTarget[], axis: DistributionAxis): ReadonlyMap<string, number>
  {
    const shifts = new Map<string, number>();

    if (measured.length < 3) {
      return shifts;
    }

    const isHorizontal = axis === "horizontal";
    const start = (entry: MeasuredTarget): number => isHorizontal ? entry.bounds.x : entry.bounds.y;
    const size = (entry: MeasuredTarget): number => isHorizontal ? entry.bounds.width : entry.bounds.height;
    const ordered = [...measured].sort((left, right) => start(left) - start(right));
    const first = ordered[0]!;
    const last = ordered[ordered.length - 1]!;
    const span = start(last) + size(last) - start(first);
    const occupied = ordered.reduce((total, entry) => total + size(entry), 0);
    const gap = (span - occupied) / (ordered.length - 1);
    let cursor = start(first);

    for (const entry of ordered) {
      shifts.set(entry.target.id, cursor - start(entry));
      cursor += size(entry) + gap;
    }

    return shifts;
  }

  private static translate(tree: SvgTree, entry: MeasuredTarget, translation: Point): readonly DocumentOperation[]
  {
    const pivot = { x: entry.bounds.x + entry.bounds.width / 2, y: entry.bounds.y + entry.bounds.height / 2 };

    return TransformManipulation.operations(tree, { targets: [entry.target], bounds: entry.bounds, pivot }, { translation });
  }

  private static measure(tree: SvgTree, target: TransformSelectionTarget): Rect | null
  {
    try {
      return BoundsMeasure.forPath(tree, target.path).bounds;
    } catch {
      return null;
    }
  }
}
