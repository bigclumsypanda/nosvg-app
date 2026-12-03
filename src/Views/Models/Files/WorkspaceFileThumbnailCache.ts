import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { WorkspaceFilePictureUrls } from "./Interfaces/WorkspaceFilePictureUrls";
import type { WorkspaceFileThumbnail } from "./Interfaces/WorkspaceFileThumbnail";

export class WorkspaceFileThumbnailCache
{
  private readonly load: (file: WorkspaceFile) => Promise<WorkspaceFilePictureUrls | null>;
  private readonly listeners = new Set<() => void>();
  private readonly requested = new Map<string, WorkspaceFile>();
  private readonly objectUrls = new Set<string>();
  private snapshot: ReadonlyMap<string, WorkspaceFileThumbnail> = new Map();
  private disposed = false;

  constructor(load: (file: WorkspaceFile) => Promise<WorkspaceFilePictureUrls | null>)
  {
    this.load = load;
  }

  get(): ReadonlyMap<string, WorkspaceFileThumbnail>
  {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  request(files: readonly WorkspaceFile[]): void
  {
    for (const file of files) {
      if (this.requested.has(file.sha256)) {
        continue;
      }

      this.requested.set(file.sha256, file);

      this.load(file).then(
        (urls) => this.settle(file.sha256, { url: urls?.url ?? null, tile: urls?.tile ?? null, missing: false }),
        () => this.settle(file.sha256, { url: null, tile: null, missing: true }),
      );
    }
  }

  restored(sha256s: readonly string[]): void
  {
    const missing = sha256s.flatMap((sha256) => {
      const file = this.requested.get(sha256);

      return file !== undefined && this.snapshot.get(sha256)?.missing === true ? [file] : [];
    });

    for (const file of missing) {
      this.requested.delete(file.sha256);
    }

    this.request(missing);
  }

  track(url: string): string
  {
    if (this.disposed) {
      URL.revokeObjectURL(url);

      return url;
    }

    this.objectUrls.add(url);

    return url;
  }

  dispose(): void
  {
    this.disposed = true;

    for (const url of this.objectUrls) {
      URL.revokeObjectURL(url);
    }

    this.objectUrls.clear();
  }

  private settle(sha256: string, thumbnail: WorkspaceFileThumbnail): void
  {
    if (this.disposed) {
      return;
    }

    this.snapshot = new Map(this.snapshot).set(sha256, thumbnail);

    for (const listener of this.listeners) {
      listener();
    }
  }
}
