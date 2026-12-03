export interface ThumbnailRecord
{
  readonly documentId: string;
  readonly cacheKey: string;
  readonly width: number;
  readonly height: number;
  readonly stale: boolean;
  readonly updatedAt: string;
}
