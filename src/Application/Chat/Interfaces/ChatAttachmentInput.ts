export interface ChatAttachmentInput
{
  readonly name: string;
  readonly mediaType: string;
  readonly sizeBytes?: number | null;
  readonly thumbnailDataUrl?: string | null;
  readonly modelDataUrl?: string | null;
  readonly documentText?: string | null;
  readonly width?: number | null;
  readonly height?: number | null;
  readonly status?: "ready" | "invalid";
  readonly errorCode?: string | null;
}
