import type { VectorizationToolContext } from "./VectorizationToolContext";

export interface VectorizationDialogScope
{
  readonly context: VectorizationToolContext;
  readonly isCurrent: () => boolean;
}
