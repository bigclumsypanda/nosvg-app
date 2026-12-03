export interface ChatAttachmentSummary
{
  readonly attachmentId: string;
  readonly name: string;
  readonly kind: "image" | "svg" | "document";
  readonly mediaType: string;
  readonly width: number | null;
  readonly height: number | null;
  readonly message: string;
  readonly placeable: boolean;
}
