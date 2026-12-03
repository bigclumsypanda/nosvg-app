import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

import type { DocumentReadSnapshot } from "./DocumentReadSnapshot";

export interface DocumentReadRuntime
{
  readonly snapshot: () => DocumentReadSnapshot;
  readonly sortingLayers: () => readonly SortingLayer[];
  readonly now: () => number;
  readonly report: (toolName: string, startedAt: number, sizeBytes: number, revision: number) => void;
}
