import type { DocumentIndexSink } from "@/Application/Ports/Interfaces/DocumentIndexSink";

import type { HomeDocument } from "./HomeDocument";
import type { HomeIndexSnapshot } from "./HomeIndexSnapshot";

export interface HomeIndexService
{
  readonly documentIndexSink: DocumentIndexSink;
  readonly snapshot: HomeIndexSnapshot;
  subscribe(listener: () => void): () => void;
  refresh(): Promise<HomeIndexSnapshot>;
  reconcile(): Promise<HomeIndexSnapshot>;
  search(query: string): Promise<readonly HomeDocument[]>;
  removeFromRecents(documentId: string): Promise<void>;
  reconcileMissingPath(filePath: string): Promise<void>;
  dispose(): void;
}
