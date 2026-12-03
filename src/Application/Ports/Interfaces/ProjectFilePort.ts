import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

export interface ProjectFilePort
{
  pickOpenProjectFile(): Promise<{ readonly path: string } | null>;
  pickSaveProjectFile(options?: { readonly suggestedName?: string }): Promise<{ readonly path: string } | null>;
  grantAssistantProjectPath(path: string, purpose: "open" | "save"): Promise<{ readonly path: string; readonly exists: boolean }>;
  reserveLibraryProjectPath(name: string): Promise<string>;
  openProjectFile(path: string): Promise<{
    readonly path: string;
    readonly project: ProjectFile;
    readonly fingerprint: DocumentFingerprint;
  }>;
  saveProjectFile(request: {
    readonly path: string;
    readonly project: ProjectFile;
    readonly revision: number;
    readonly expectedFingerprint: DocumentFingerprint | null;
    readonly sourcePath?: string | null;
  }): Promise<{
    readonly path: string;
    readonly revision: number;
    readonly fingerprint: DocumentFingerprint;
    readonly sizeBytes: number;
    readonly missingFiles?: readonly string[];
  }>;
}
