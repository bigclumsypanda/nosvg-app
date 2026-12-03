import type { ThumbnailRepository } from "@/Application/Persistence/Interfaces/ThumbnailRepository";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";

export interface ThumbnailServiceDependencies
{
  readonly renderer: RendererAccessPort;
  readonly thumbnails?: Pick<ThumbnailRepository, "upsert" | "invalidate">;
  readonly maxCacheBytes?: number;
}
