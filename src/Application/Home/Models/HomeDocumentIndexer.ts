import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import type { OpenedNoSvgDocument } from "@/Application/Ports/Interfaces/OpenedNoSvgDocument";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";

import { HomePathResolver } from "./HomePathResolver";

export class HomeDocumentIndexer
{
  private readonly persistence: DatabaseService;

  constructor(persistence: DatabaseService)
  {
    this.persistence = persistence;
  }

  async indexOpened(opened: OpenedNoSvgDocument): Promise<void>
  {
    const manifest = opened.document.manifest;

    if (manifest === null) {
      return;
    }

    const existing = await this.persistence.documents.findByPath(opened.path);
    const id = existing?.id ?? manifest.document.uuid;

    await this.persistence.documents.upsert({
      id,
      projectId: null,
      filePath: opened.path,
      fileName: HomePathResolver.baseName(opened.path),
      title: manifest.document.name,
      contentFingerprint: opened.fingerprint.sha256,
      sizeBytes: opened.fingerprint.sizeBytes,
      modifiedAt: opened.fingerprint.modifiedAt,
      updatedAt: manifest.document.updatedAt,
    });

    await this.persistence.recents.recordOpen(id, new Date().toISOString());
  }

  async indexSaved(id: DocumentId, path: string, manifest: NoSvgManifest): Promise<void>
  {
    const existing = await this.persistence.documents.findByPath(path);

    await this.persistence.documents.upsert({
      id,
      projectId: existing?.projectId ?? null,
      filePath: path,
      fileName: HomePathResolver.baseName(path),
      title: manifest.document.name,
      updatedAt: manifest.document.updatedAt,
    });

    await this.persistence.recents.recordEdit(id, new Date().toISOString());
    await this.persistence.thumbnails.invalidate(id);
  }
}
