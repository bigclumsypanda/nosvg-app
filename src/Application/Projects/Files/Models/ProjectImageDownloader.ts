import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import { PROJECT_IMAGE_DOWNLOAD } from "../Config/ProjectImageDownloadConfig";
import type { PictureDownloadCall } from "../Interfaces/PictureDownloadCall";
import type { PictureTranscoder } from "../Interfaces/PictureTranscoder";
import { PictureKind } from "./PictureKind";
import type { WorkspaceFileService } from "./WorkspaceFileService";

export class ProjectImageDownloader
{
  private readonly download: (url: string, signal: AbortSignal) => Promise<Uint8Array>;
  private readonly service: WorkspaceFileService;
  private readonly transcoder: PictureTranscoder;

  constructor(dependencies: {
    readonly download: (url: string, signal: AbortSignal) => Promise<Uint8Array>;
    readonly service: WorkspaceFileService;
    readonly transcoder: PictureTranscoder;
  })
  {
    this.download = dependencies.download;
    this.service = dependencies.service;
    this.transcoder = dependencies.transcoder;
  }

  async save(url: string, name: string | null, call: PictureDownloadCall): Promise<WorkspaceFile>
  {
    const projectId = this.service.currentProjectId();
    const controller = new AbortController();
    const stop = (): void => controller.abort();
    const timer = globalThis.setTimeout(() => controller.abort(new Error("the download took too long")), PROJECT_IMAGE_DOWNLOAD.timeoutMs);

    call.signal?.addEventListener("abort", stop, { once: true });

    if (call.signal?.aborted === true) {
      stop();
    }

    try {
      const picture = await this.picture(await this.download(url, controller.signal));
      const stem = WorkspaceFiles.stem(name ?? ProjectImageDownloader.baseName(url)) || "picture";
      const proceed = (): boolean => !controller.signal.aborted && call.isCurrent();
      const result = await this.service.addEach([{ name: `${stem}.${picture.extension}`, bytes: picture.bytes }], projectId, proceed);
      const file = result.files[0] ?? null;

      if (file !== null) {
        return file;
      }

      throw new Error(result.rejected.length > 0 ? result.rejected.join("; ") : "stopped, or another project or Pack is open now; nothing was saved");
    } catch (error) {
      throw controller.signal.aborted ? ProjectImageDownloader.stopped(controller.signal) : error;
    } finally {
      globalThis.clearTimeout(timer);
      call.signal?.removeEventListener("abort", stop);
    }
  }

  private async picture(bytes: Uint8Array): Promise<{ readonly bytes: Uint8Array; readonly extension: string }>
  {
    const kind = PictureKind.of(bytes);

    if (kind !== null) {
      return { bytes, extension: kind === "jpeg" ? "jpg" : kind };
    }

    try {
      return { bytes: await this.transcoder.toPng(bytes), extension: "png" };
    } catch {
      throw new Error("the link gave no picture NoSVG can read");
    }
  }

  private static stopped(signal: AbortSignal): Error
  {
    const reason: unknown = signal.reason;

    return reason instanceof Error && reason.message === "the download took too long" ? reason : new Error("the call was stopped; nothing was saved");
  }

  private static baseName(url: string): string
  {
    try {
      const path = new URL(url).pathname;

      return decodeURIComponent(path.slice(path.lastIndexOf("/") + 1)).trim();
    } catch {
      return "";
    }
  }
}
