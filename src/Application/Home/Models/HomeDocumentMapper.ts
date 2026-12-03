import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import type { DocumentRecord } from "@/Application/Persistence/Interfaces/DocumentRecord";
import type { RecentDocumentRecord } from "@/Application/Persistence/Interfaces/RecentDocumentRecord";
import type { ThumbnailRecord } from "@/Application/Persistence/Interfaces/ThumbnailRecord";

import type { HomeDocument } from "../Interfaces/HomeDocument";

export class HomeDocumentMapper
{
  static toDocument(document: DocumentRecord, recent: { readonly openedAt: string; readonly editedAt: string | null } | null, thumbnail: ThumbnailRecord | null): HomeDocument
  {
    return {
      id: document.id,
      filePath: document.filePath,
      fileName: document.fileName,
      title: document.title ?? document.fileName,
      lastEditedAt: recent?.editedAt ?? document.modifiedAt,
      lastOpenedAt: recent?.openedAt ?? document.updatedAt,
      isMissing: document.isMissing,
      thumbnail,
    };
  }

  static async toRecent(persistence: DatabaseService, recent: RecentDocumentRecord): Promise<HomeDocument>
  {
    const document = await persistence.documents.get(recent.documentId);
    const thumbnail = await persistence.thumbnails.get(recent.documentId);

    const record: DocumentRecord = document ?? {
      id: recent.documentId,
      projectId: null,
      filePath: recent.filePath,
      fileName: recent.fileName,
      title: recent.title,
      contentFingerprint: null,
      sizeBytes: null,
      modifiedAt: null,
      isMissing: recent.isMissing,
      createdAt: recent.openedAt,
      updatedAt: recent.openedAt,
    };

    return HomeDocumentMapper.toDocument(record, recent, thumbnail);
  }
}
