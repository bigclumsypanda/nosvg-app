import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";

import type { ChatAttachmentFit } from "../Types/ChatAttachmentFit";

export interface ChatAttachmentPlacementRequest
{
  readonly artwork: SvgTree;
  readonly frame: ViewBox;
  readonly parentId: string;
  readonly source: ViewBox;
  readonly target: Rect | null;
  readonly fit: ChatAttachmentFit | null;
}
