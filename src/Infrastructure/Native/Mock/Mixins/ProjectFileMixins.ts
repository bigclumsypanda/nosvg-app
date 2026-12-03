import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import { ProjectFileSerializer } from "@/Application/Projects/ProjectFiles/Models/ProjectFileSerializer";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import { MOCK_LIBRARY_DIR } from "../Config/MockProjectLibraryConfig";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

function fingerprint(bridge: MockNativeBridge, path: string): DocumentFingerprint
{
  bridge.projectFileCounter += 1;

  return {
    modifiedAt: new Date().toISOString(),
    path,
    sha256: `mock-project-${bridge.projectFileCounter}`,
    sizeBytes: 1,
  };
}

export const projectFileMockMethods = {
  pickOpenProjectFile(this: MockNativeBridge): Promise<{ readonly path: string } | null>
  {
    this.calls.push("pickOpenProjectFile");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.nextProjectPick);
  },

  pickSaveProjectFile(this: MockNativeBridge): Promise<{ readonly path: string } | null>
  {
    this.calls.push("pickSaveProjectFile");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    return Promise.resolve(this.nextProjectPick);
  },

  grantAssistantProjectPath(this: MockNativeBridge, path: string, purpose: "open" | "save"): Promise<{ readonly path: string; readonly exists: boolean }>
  {
    this.calls.push("grantAssistantProjectPath");

    const named = purpose === "save" && !path.toLowerCase().endsWith(".nosvg") ? `${path}.nosvg` : path;
    const exists = this.projectFiles[named] !== undefined;

    if (!named.startsWith("/") || (purpose === "open" && !exists)) {
      return Promise.reject(new Error(`no NoSVG project file at ${path}`));
    }

    return Promise.resolve({ path: named, exists });
  },

  reserveLibraryProjectPath(this: MockNativeBridge, name: string): Promise<string>
  {
    this.calls.push("reserveLibraryProjectPath");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const stem = name.replace(/[<>:"/\\|?*\p{Cc}]/gu, " ").replace(/\s+/g, " ").replace(/^[.\s]+|[.\s]+$/g, "") || "Untitled project";
    const taken = (path: string): boolean => this.projectFiles[path] !== undefined || this.libraryReservations.has(path.toLowerCase());

    for (let number = 1;; number += 1) {
      const path = `${MOCK_LIBRARY_DIR}/${number === 1 ? stem : `${stem} ${number}`}.nosvg`;

      if (!taken(path)) {
        this.libraryReservations.add(path.toLowerCase());

        return Promise.resolve(path);
      }
    }
  },

  openProjectFile(this: MockNativeBridge, path: string): Promise<{
    readonly path: string;
    readonly project: ProjectFile;
    readonly fingerprint: DocumentFingerprint;
  }>
  {
    this.calls.push("openProjectFile");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const stored = this.projectFiles[path];

    if (stored === undefined) {
      return Promise.reject(new Error(`no stored project at '${path}'`));
    }

    const restored = ProjectFileSerializer.fromEntries(ProjectFileSerializer.toEntries(stored), stored.updatedAt);
    const print = this.projectFingerprints[path] ?? fingerprint(this, path);
    this.projectFingerprints[path] = print;

    return Promise.resolve({ fingerprint: print, path, project: restored });
  },

  saveProjectFile(this: MockNativeBridge, request: {
    readonly path: string;
    readonly project: ProjectFile;
    readonly revision: number;
    readonly expectedFingerprint: DocumentFingerprint | null;
  }): Promise<{
    readonly path: string;
    readonly revision: number;
    readonly fingerprint: DocumentFingerprint;
    readonly sizeBytes: number;
  }>
  {
    this.calls.push("saveProjectFile");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    if (this.nextSaveFailure !== null) {
      const failure = this.nextSaveFailure;
      this.nextSaveFailure = null;

      return Promise.reject(failure.error ?? new Error("mock project save failure"));
    }

    const existing = this.projectFingerprints[request.path];

    if (existing !== undefined && request.expectedFingerprint !== null && existing.sha256 !== request.expectedFingerprint.sha256) {
      return Promise.reject(new Error("external conflict: fingerprint mismatch"));
    }

    const restored = ProjectFileSerializer.fromEntries(ProjectFileSerializer.toEntries(request.project), request.project.updatedAt);
    const print = fingerprint(this, request.path);
    this.projectFiles[request.path] = restored;
    this.projectFingerprints[request.path] = print;
    this.files = { ...this.files, [request.path]: "project-container" };

    return Promise.resolve({
      fingerprint: print,
      path: request.path,
      revision: request.revision,
      sizeBytes: JSON.stringify(restored).length,
    });
  },
};
