import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import { WHITESPACE_ONLY } from "../Config/SubtreeExtractionConfig";

export class SubtreeNodeCompactor
{
  static compactChildren(children: readonly SvgNode[]): SvgNode[]
  {
    return children
      .filter((child) => child.kind !== "comment")
      .filter((child) => child.kind !== "text" || !WHITESPACE_ONLY.test(child.data));
  }
}
