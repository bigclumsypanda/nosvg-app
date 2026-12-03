import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import type { FrameId } from "@/Domain/Project/Types/FrameId";

export class FrameDocumentId
{
  static toDocumentId(frameId: FrameId): DocumentId
  {
    return frameId as unknown as DocumentId;
  }

  static toFrameId(documentId: DocumentId): FrameId
  {
    return documentId as unknown as FrameId;
  }
}
