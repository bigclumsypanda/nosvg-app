import type { ThumbnailRepository } from "@/Application/Persistence/Interfaces/ThumbnailRepository";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { DrawOrderRendering } from "@/Application/Rendering/DrawOrder/DrawOrderRendering";
import { RenderFontSettings } from "@/Application/Rendering/Fonts/RenderFontSettings";
import { ThumbnailServiceFactory } from "@/Application/Rendering/Thumbnails/ThumbnailServiceFactory";
import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import { HOME_PROJECT_PREVIEW_MAX_DIMENSION } from "../Config/HomeProjectPreviewConfig";
import type { HomeProjectPreview } from "../Interfaces/HomeProjectPreview";
import type { HomeProjectPreviewService } from "../Interfaces/HomeProjectPreviewService";
import type { HomeProjectPreviewSource } from "../Interfaces/HomeProjectPreviewSource";
import { HomeProjectPreviewScheduler } from "./HomeProjectPreviewScheduler";

export class HomeProjectPreviewServiceFactory
{
  static create(bridge: NativeBridge, thumbnailRepository: Pick<ThumbnailRepository, "upsert" | "invalidate">): HomeProjectPreviewService
  {
    const thumbnails = ThumbnailServiceFactory.create({ renderer: bridge, thumbnails: thumbnailRepository });
    const scheduler = new HomeProjectPreviewScheduler();
    const fingerprints = new Map<string, string>();
    const requests = new Map<string, number>();
    let nextRequest = 0;
    let disposed = false;

    async function loadProject(source: HomeProjectPreviewSource, request: number, signal?: AbortSignal): Promise<HomeProjectPreview | null>
    {
      if (disposed || requests.get(source.id) !== request || HomeProjectPreviewServiceFactory.isAborted(signal) || source.isMissing) {
        return null;
      }

      const opened = await bridge.openProjectFile(source.filePath);

      if (requests.get(source.id) !== request || HomeProjectPreviewServiceFactory.isAborted(signal) || (opened.project.id as string) !== source.id) {
        return null;
      }

      const frame = HomeProjectPreviewServiceFactory.firstFrame(opened.project);

      if (frame === null) {
        return null;
      }

      const previousFingerprint = fingerprints.get(source.id);

      if (previousFingerprint !== undefined && previousFingerprint !== opened.fingerprint.sha256) {
        thumbnails.cancel(source.id);
      }

      fingerprints.set(source.id, opened.fingerprint.sha256);

      const svg = DrawOrderRendering.markup(frame.content.artwork, frame.content.manifest, opened.project.sortingLayers);

      const outcome = await thumbnails.render({
        documentId: source.id,
        visualRevision: 1,
        sourceKey: opened.fingerprint.sha256,
        svg,
        // Safe only because native project open validates the archive and rejects executable SVG before this reaches the renderer.
        sanitized: true,
        settings: {
          ...HomeProjectPreviewServiceFactory.size(frame),
          background: frame.background.mode === "solid" ? { kind: "solid", color: frame.background.color } : { kind: "transparent" },
          fonts: await RenderFontSettings.forMarkup(svg),
        },
      });

      if (requests.get(source.id) !== request || HomeProjectPreviewServiceFactory.isAborted(signal) || outcome.status !== "ready") {
        return null;
      }

      return {
        documentId: source.id,
        bytes: outcome.bytes,
        width: outcome.width,
        height: outcome.height,
        transparent: frame.background.mode === "transparent",
      };
    }

    return {
      load(source, signal)
      {
        const request = ++nextRequest;
        requests.set(source.id, request);

        return scheduler.schedule(() => loadProject(source, request, signal), signal);
      },
      dispose()
      {
        disposed = true;
        scheduler.dispose();
        thumbnails.dispose();
        fingerprints.clear();
        requests.clear();
      },
    };
  }

  private static firstFrame(project: ProjectFile): Frame | null
  {
    const frameId = project.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      return null;
    }

    return project.frames.find((frame) => frame.id === frameId) ?? null;
  }

  private static isAborted(signal: AbortSignal | undefined): boolean
  {
    return signal?.aborted === true;
  }

  private static size(frame: Frame): { readonly width: number; readonly height: number }
  {
    const viewBox = frame.content.manifest.canvas.viewBox;
    const ratio = viewBox.width / viewBox.height;

    if (ratio >= 1) {
      return {
        width: HOME_PROJECT_PREVIEW_MAX_DIMENSION,
        height: Math.max(1, Math.round(HOME_PROJECT_PREVIEW_MAX_DIMENSION / ratio)),
      };
    }

    return {
      width: Math.max(1, Math.round(HOME_PROJECT_PREVIEW_MAX_DIMENSION * ratio)),
      height: HOME_PROJECT_PREVIEW_MAX_DIMENSION,
    };
  }
}
