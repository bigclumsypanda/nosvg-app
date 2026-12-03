import type { ThumbnailSettings } from "./ThumbnailSettings";

export interface ThumbnailRequest
{
  readonly documentId: string;
  readonly visualRevision: number;
  readonly sourceKey?: string;
  readonly svg: string;
  // Pass true only for sanitizer output; the native renderer refuses the request otherwise.
  readonly sanitized?: boolean;
  readonly settings: ThumbnailSettings;
  readonly signal?: AbortSignal;
}
