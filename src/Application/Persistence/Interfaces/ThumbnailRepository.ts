import type { ThumbnailRecord } from "./ThumbnailRecord";
import type { ThumbnailUpsertInput } from "./ThumbnailUpsertInput";

export interface ThumbnailRepository
{
  upsert(input: ThumbnailUpsertInput): Promise<void>;
  get(documentId: string): Promise<ThumbnailRecord | null>;
  invalidate(documentId: string): Promise<void>;
  remove(documentId: string): Promise<void>;
}
