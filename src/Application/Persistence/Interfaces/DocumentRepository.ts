import type { DocumentRecord } from "./DocumentRecord";
import type { DocumentUpsertInput } from "./DocumentUpsertInput";

export interface DocumentRepository
{
  upsert(input: DocumentUpsertInput): Promise<void>;
  get(id: string): Promise<DocumentRecord | null>;
  findByPath(filePath: string): Promise<DocumentRecord | null>;
  search(query: string, limit: number): Promise<readonly DocumentRecord[]>;
  relinkPath(id: string, newFilePath: string, newFileName: string, at: string): Promise<void>;
  markMissing(id: string, at: string): Promise<void>;
  markPresent(id: string, at: string): Promise<void>;
  reconcileMissingPath(filePath: string, at: string): Promise<number>;
}
