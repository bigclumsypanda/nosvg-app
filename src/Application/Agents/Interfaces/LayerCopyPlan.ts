import type { SubtreeExtractionWarning } from "@/Application/Documents/Interfaces/SubtreeExtractionWarning";

export interface LayerCopyPlan
{
  readonly subtreeXml: string;
  readonly newRootId: string;
  readonly renames: ReadonlyMap<string, string>;
  readonly warnings: readonly SubtreeExtractionWarning[];
}
