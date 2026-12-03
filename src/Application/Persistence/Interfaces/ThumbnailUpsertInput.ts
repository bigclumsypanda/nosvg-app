export interface ThumbnailUpsertInput
{
  readonly documentId: string;
  readonly cacheKey: string;
  readonly width: number;
  readonly height: number;
  readonly updatedAt: string;
}
