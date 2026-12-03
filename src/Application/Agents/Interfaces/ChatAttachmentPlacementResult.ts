import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";

import type { ChatAttachmentFit } from "../Types/ChatAttachmentFit";

export interface ChatAttachmentPlacementResult
{
  readonly transform: string;
  readonly target: Rect;
  readonly fit: ChatAttachmentFit;
  readonly intoSlot: boolean;
  readonly sourceToFrame: Matrix2D;
}
