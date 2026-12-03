import type { RefObject } from "react";

export interface ChatFollowLatestRefs
{
  readonly viewportRef: RefObject<HTMLDivElement | null>;
  readonly contentRef: RefObject<HTMLDivElement | null>;
}
