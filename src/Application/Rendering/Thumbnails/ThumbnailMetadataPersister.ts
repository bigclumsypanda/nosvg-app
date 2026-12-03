import type { ThumbnailRepository } from "@/Application/Persistence/Interfaces/ThumbnailRepository";
import type { RenderPngResult } from "@/Application/Ports/Interfaces/RenderPngResult";

import type { ThumbnailRequest } from "../Interfaces/ThumbnailRequest";
import type { ThumbnailWarning } from "../Interfaces/ThumbnailWarning";
import { ThumbnailWarnings } from "./ThumbnailWarnings";

export class ThumbnailMetadataPersister
{
  private readonly thumbnails: Pick<ThumbnailRepository, "upsert" | "invalidate"> | undefined;

  constructor(thumbnails: Pick<ThumbnailRepository, "upsert" | "invalidate"> | undefined)
  {
    this.thumbnails = thumbnails;
  }

  async upsert(request: ThumbnailRequest, cacheKey: string, result: RenderPngResult): Promise<ThumbnailWarning[]>
  {
    if (this.thumbnails === undefined) {
      return [];
    }

    try {
      await this.thumbnails.upsert({
        documentId: request.documentId,
        cacheKey,
        width: result.width,
        height: result.height,
        updatedAt: new Date().toISOString(),
      });

      return [];
    } catch (error) {
      return [
        ThumbnailWarnings.create("cache_persist_failed", `thumbnail metadata could not be persisted: ${error instanceof Error ? error.message : String(error)}`),
      ];
    }
  }
}
