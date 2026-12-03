export interface PictureDownloadCall
{
  readonly signal?: AbortSignal;
  readonly isCurrent: () => boolean;
}
