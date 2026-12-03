import type { HomeProjectPreview } from "./HomeProjectPreview";
import type { HomeProjectPreviewSource } from "./HomeProjectPreviewSource";

export interface HomeProjectPreviewService
{
  load(source: HomeProjectPreviewSource, signal?: AbortSignal): Promise<HomeProjectPreview | null>;
  dispose(): void;
}
