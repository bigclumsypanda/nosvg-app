import { RENDER_ENGINE_COMPATIBILITY_KEY } from "@/Application/Ports/Config/RenderEngineCompatibilityKey";
import type { RenderFontConfig } from "@/Application/Ports/Interfaces/RenderFontConfig";

import { DEFAULT_BACKGROUND } from "../Config/ThumbnailDefaults";
import type { ThumbnailRequest } from "../Interfaces/ThumbnailRequest";

export class ThumbnailCacheKey
{
  static build(request: Pick<ThumbnailRequest, "documentId" | "visualRevision" | "sourceKey" | "settings">, engineKey = RENDER_ENGINE_COMPATIBILITY_KEY): string
  {
    const settings = request.settings;

    const settingsKey = JSON.stringify({
      width: settings.width ?? null,
      height: settings.height ?? null,
      scale: settings.scale ?? null,
      bounds: settings.bounds === undefined ? null : {
        x: settings.bounds.x,
        y: settings.bounds.y,
        width: settings.bounds.width,
        height: settings.bounds.height,
      },
      background: settings.background?.kind === "solid" ? { kind: "solid", color: settings.background.color } : DEFAULT_BACKGROUND,
      fonts: {
        loadSystemFonts: settings.fonts?.loadSystemFonts ?? false,
        bundledFonts: ThumbnailCacheKey.fontKey(settings.fonts),
      },
    });

    return [
      "thumbnail-v2",
      encodeURIComponent(request.documentId),
      request.visualRevision,
      encodeURIComponent(request.sourceKey ?? "revision"),
      encodeURIComponent(engineKey),
      settingsKey,
    ].join("|");
  }

  private static fontKey(fonts: RenderFontConfig | undefined): string
  {
    if (fonts === undefined) {
      return "default";
    }

    if (fonts.cacheKey !== undefined) {
      return fonts.cacheKey;
    }

    return (fonts.bundledFonts ?? []).map((bytes) => ThumbnailCacheKey.bytesFingerprint(bytes)).join(",");
  }

  private static bytesFingerprint(bytes: Uint8Array): string
  {
    let hash = 2_166_136_261;

    for (const byte of bytes) {
      hash ^= byte;
      hash = Math.imul(hash, 16_777_619);
    }

    return `${bytes.byteLength.toString(16)}-${(hash >>> 0).toString(16)}`;
  }
}
