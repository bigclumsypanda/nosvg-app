import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import type { DrawOrderLink } from "./DrawOrderLink";

export interface DrawOrderShell
{
  readonly link: DrawOrderLink;
  readonly children: SvgNode[];
}
