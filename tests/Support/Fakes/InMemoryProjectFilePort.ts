import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export class InMemoryProjectFilePort implements ProjectFilePort
{
  private readonly stored = new Map<string, { project: ProjectFile; fingerprint: DocumentFingerprint }>();
  private counter = 0;
  nextPickedPath: string | null = "/mem/project.nosvg";
  lastSuggestedName: string | null = null;
  lastSourcePath: string | null = null;
  nextMissingFiles: readonly string[] = [];

  pickOpenProjectFile(): Promise<{ readonly path: string } | null>
  {
    return Promise.resolve(this.nextPickedPath === null ? null : { path: this.nextPickedPath });
  }

  pickSaveProjectFile(options?: { readonly suggestedName?: string }): Promise<{ readonly path: string } | null>
  {
    this.lastSuggestedName = options?.suggestedName ?? null;

    return Promise.resolve(this.nextPickedPath === null ? null : { path: this.nextPickedPath });
  }

  grantAssistantProjectPath(path: string, purpose: "open" | "save"): Promise<{ readonly path: string; readonly exists: boolean }>
  {
    const named = purpose === "save" && !path.endsWith(".nosvg") ? `${path}.nosvg` : path;

    return Promise.resolve({ path: named, exists: this.stored.has(named) });
  }

  reserveLibraryProjectPath(name: string): Promise<string>
  {
    let path = `/library/${name}.nosvg`;

    for (let number = 2; this.stored.has(path); number += 1) {
      path = `/library/${name} ${number}.nosvg`;
    }

    return Promise.resolve(path);
  }

  openProjectFile(path: string): Promise<{ readonly path: string; readonly project: ProjectFile; readonly fingerprint: DocumentFingerprint }>
  {
    const entry = this.stored.get(path);

    if (entry === undefined) {
      return Promise.reject(new Error(`no stored project at '${path}'`));
    }

    return Promise.resolve({ fingerprint: entry.fingerprint, path, project: entry.project });
  }

  saveProjectFile(request: {
    readonly path: string;
    readonly project: ProjectFile;
    readonly revision: number;
    readonly expectedFingerprint: DocumentFingerprint | null;
    readonly sourcePath?: string | null;
  }): Promise<{ readonly path: string; readonly revision: number; readonly fingerprint: DocumentFingerprint; readonly sizeBytes: number; readonly missingFiles?: readonly string[] }>
  {
    this.lastSourcePath = request.sourcePath ?? null;

    const existing = this.stored.get(request.path);

    if (existing !== undefined && request.expectedFingerprint !== null && existing.fingerprint.sha256 !== request.expectedFingerprint.sha256) {
      return Promise.reject(new Error("external conflict: fingerprint mismatch"));
    }

    this.counter += 1;

    const fingerprint: DocumentFingerprint = {
      modifiedAt: new Date().toISOString(),
      path: request.path,
      sha256: `mem-${this.counter}`,
      sizeBytes: JSON.stringify(request.project).length,
    };

    this.stored.set(request.path, { fingerprint, project: request.project });

    const missingFiles = this.nextMissingFiles;

    this.nextMissingFiles = [];

    return Promise.resolve({ fingerprint, path: request.path, revision: request.revision, sizeBytes: fingerprint.sizeBytes, ...(missingFiles.length === 0 ? {} : { missingFiles }) });
  }

  seed(path: string, project: ProjectFile): void
  {
    this.counter += 1;

    this.stored.set(path, {
      fingerprint: { modifiedAt: new Date().toISOString(), path, sha256: `mem-${this.counter}`, sizeBytes: 1 },
      project,
    });
  }
}
