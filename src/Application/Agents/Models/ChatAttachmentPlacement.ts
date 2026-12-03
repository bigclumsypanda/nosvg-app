import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import { LayerClipSlots } from "@/Domain/Layers/Models/LayerClipSlots";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import type { ChatAttachmentPlacementRequest } from "../Interfaces/ChatAttachmentPlacementRequest";
import type { ChatAttachmentPlacementResult } from "../Interfaces/ChatAttachmentPlacementResult";
import type { ChatAttachmentFit } from "../Types/ChatAttachmentFit";

export class ChatAttachmentPlacement
{
  static resolve(request: ChatAttachmentPlacementRequest): ChatAttachmentPlacementResult
  {
    const parent = SvgNavigation.resolveTarget(request.artwork, request.parentId);

    if (parent === undefined) {
      throw new RangeError(`parent layer '${request.parentId}' does not exist`);
    }

    const slot = request.target === null ? ChatAttachmentPlacement.slotBounds(request, parent.node) : null;
    const target = request.target ?? slot ?? ChatAttachmentPlacement.naturalBox(request.source, request.frame);
    const fit = request.fit ?? (slot === null ? "contain" : "cover");
    const inFrame = ChatAttachmentPlacement.fitMatrix(request.source, target, fit);
    const parentSpace = AffineMatrix.invert(BoundsMeasure.localToRootMatrix(request.artwork, parent.path));

    return { transform: AffineMatrix.serialize(AffineMatrix.multiply(parentSpace, inFrame)), target, fit, intoSlot: slot !== null, sourceToFrame: inFrame };
  }

  private static slotBounds(request: ChatAttachmentPlacementRequest, parent: SvgElement): Rect | null
  {
    const slotId = LayerClipSlots.slotIdOf(parent);
    const slot = slotId === null ? undefined : SvgNavigation.findBySvgId(request.artwork, slotId);

    if (slot === undefined) {
      return null;
    }

    return BoundsMeasure.forPath(request.artwork, slot.path).bounds;
  }

  private static naturalBox(source: ViewBox, frame: ViewBox): Rect
  {
    const scale = Math.min(1, frame.width / Math.max(source.width, 1), frame.height / Math.max(source.height, 1));
    const width = source.width * scale;
    const height = source.height * scale;

    return { x: frame.minX + (frame.width - width) / 2, y: frame.minY + (frame.height - height) / 2, width, height };
  }

  private static fitMatrix(source: ViewBox, target: Rect, fit: ChatAttachmentFit): Matrix2D
  {
    const scaleX = target.width / Math.max(source.width, Number.EPSILON);
    const scaleY = target.height / Math.max(source.height, Number.EPSILON);

    if (fit === "stretch") {
      return { a: scaleX, b: 0, c: 0, d: scaleY, e: target.x - source.minX * scaleX, f: target.y - source.minY * scaleY };
    }

    const scale = fit === "cover" ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
    const offsetX = target.x + (target.width - source.width * scale) / 2 - source.minX * scale;
    const offsetY = target.y + (target.height - source.height * scale) / 2 - source.minY * scale;

    return { a: scale, b: 0, c: 0, d: scale, e: offsetX, f: offsetY };
  }
}
