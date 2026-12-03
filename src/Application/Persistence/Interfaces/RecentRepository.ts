import type { RecentDocumentRecord } from "./RecentDocumentRecord";
import type { RecentRecord } from "./RecentRecord";

export interface RecentRepository
{
  recordOpen(documentId: string, at: string): Promise<void>;
  recordEdit(documentId: string, at: string): Promise<void>;
  list(limit: number): Promise<readonly RecentDocumentRecord[]>;
  listUnavailable(limit: number): Promise<readonly RecentDocumentRecord[]>;
  get(documentId: string): Promise<RecentRecord | null>;
  remove(documentId: string): Promise<void>;
  setPinned(documentId: string, pinned: boolean): Promise<void>;
}
