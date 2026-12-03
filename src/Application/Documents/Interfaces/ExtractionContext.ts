import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import type { IndexedElement } from "./IndexedElement";
import type { SubtreeExtractionWarning } from "./SubtreeExtractionWarning";

export interface ExtractionContext
{
  readonly warnings: SubtreeExtractionWarning[];
  readonly idIndex: ReadonlyMap<string, IndexedElement>;
  readonly selectedContent: ReadonlySet<SvgElement>;
  readonly selectedContentIds: ReadonlySet<string>;
  readonly referenceRoots: readonly SvgElement[];
  readonly dependencies: SvgElement[];
  readonly visitedDependencyIds: Set<string>;
}
