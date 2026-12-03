import { FRAME_LAYOUT_CONFIG } from "../Config/FrameLayoutConfig";
import type { FramePlacement } from "../Interfaces/FramePlacement";
import type { FramePlacementInput } from "../Interfaces/FramePlacementInput";
import type { FrameRect } from "../Interfaces/FrameRect";
import { FrameLayoutEngine } from "./FrameLayoutEngine";
import { FrameOverlapChecker } from "./FrameOverlapChecker";
import { FrameRectValidator } from "./FrameRectValidator";

export class FramePlacementPolicy
{
  static place(input: FramePlacementInput): FramePlacement | null
  {
    const gap = FRAME_LAYOUT_CONFIG.gap;
    const sizeIssues = FrameRectValidator.validate({ x: 0, y: 0, width: input.width, height: input.height });

    if (sizeIssues.length > 0) {
      return null;
    }

    const candidates = FramePlacementPolicy.candidates(input);

    for (const candidate of candidates) {
      const issues = FrameRectValidator.validate(candidate);

      if (issues.length > 0) {
        continue;
      }

      const occupied = input.entries.some((entry) => FrameOverlapChecker.violates(candidate, entry.rect, gap));

      if (!occupied) {
        return { rect: candidate, rects: { [input.newFrameId as string]: candidate }, pushedCount: 0 };
      }
    }

    const preferred = candidates[0];

    if (preferred === undefined) {
      return null;
    }

    const result = FrameLayoutEngine.resolve({
      entries: input.entries,
      frameOrder: input.frameOrder,
      initiatingId: input.newFrameId,
      proposedRect: preferred,
      push: { dx: 0, dy: 0 },
    });

    if (!result.ok) {
      return null;
    }

    return { rect: preferred, rects: result.proposal.rects, pushedCount: result.pushedCount };
  }

  private static candidates(input: FramePlacementInput): readonly FrameRect[]
  {
    const gap = FRAME_LAYOUT_CONFIG.gap;
    const byId = new Map<string, FrameRect>(input.entries.map((entry) => [entry.id as string, entry.rect]));
    const list: FrameRect[] = [];

    if (input.desiredPoint !== undefined) {
      list.push({ x: input.desiredPoint.x, y: input.desiredPoint.y, width: input.width, height: input.height });
    }

    const activeRect = input.activeFrameId === undefined ? undefined : byId.get(input.activeFrameId);

    if (activeRect !== undefined) {
      list.push({ x: activeRect.x + activeRect.width + gap, y: activeRect.y, width: input.width, height: input.height });
    }

    const lastId = input.frameOrder[input.frameOrder.length - 1];
    const lastRect = lastId === undefined ? undefined : byId.get(lastId);

    if (lastRect !== undefined && (activeRect === undefined || (lastRect.x !== activeRect.x || lastRect.y !== activeRect.y))) {
      list.push({ x: lastRect.x + lastRect.width + gap, y: lastRect.y, width: input.width, height: input.height });
    }

    if (list.length === 0) {
      list.push({ x: 0, y: 0, width: input.width, height: input.height });
    }

    const anchors: FrameRect[] = [];

    for (const frameId of input.frameOrder) {
      const rect = byId.get(frameId);

      if (rect === undefined) {
        continue;
      }

      anchors.push({ x: rect.x + rect.width + gap, y: rect.y, width: input.width, height: input.height });
      anchors.push({ x: rect.x, y: rect.y + rect.height + gap, width: input.width, height: input.height });
    }

    const preferred = list[0] as FrameRect;
    const deduped = new Map<string, FrameRect>();

    for (const candidate of [...list, ...anchors]) {
      deduped.set(`${candidate.x}:${candidate.y}`, candidate);
    }

    const lanes = [...deduped.values()].filter((candidate) => candidate !== preferred);

    lanes.sort((first, second) => {
      const firstDistance = Math.abs(first.x - preferred.x) + Math.abs(first.y - preferred.y);
      const secondDistance = Math.abs(second.x - preferred.x) + Math.abs(second.y - preferred.y);

      if (firstDistance !== secondDistance) {
        return firstDistance - secondDistance;
      }

      if (first.x !== second.x) {
        return first.x - second.x;
      }

      return first.y - second.y;
    });

    return [preferred, ...lanes].slice(0, FRAME_LAYOUT_CONFIG.maxPlacementCandidates);
  }
}
