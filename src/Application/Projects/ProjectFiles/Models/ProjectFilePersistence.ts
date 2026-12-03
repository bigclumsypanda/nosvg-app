import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { PersistenceStatus } from "../Types/PersistenceStatus";

export class ProjectFilePersistence
{
  private canonicalPathValue: string | null = null;
  private fingerprintValue: DocumentFingerprint | null = null;
  private persistedRevisionValue = 0;
  private conflictPaused = false;
  private lastErrorValue: string | null = null;
  private inFlightCount = 0;
  private chain: Promise<void> = Promise.resolve();

  get canonicalPath(): string | null
  {
    return this.canonicalPathValue;
  }

  get fingerprint(): DocumentFingerprint | null
  {
    return this.fingerprintValue;
  }

  get persistedRevision(): number
  {
    return this.persistedRevisionValue;
  }

  get externalConflict(): boolean
  {
    return this.conflictPaused;
  }

  get lastError(): string | null
  {
    return this.lastErrorValue;
  }

  get saving(): boolean
  {
    return this.inFlightCount > 0;
  }

  resetForNew(): void
  {
    this.canonicalPathValue = null;
    this.fingerprintValue = null;
    this.persistedRevisionValue = 0;
    this.conflictPaused = false;
    this.lastErrorValue = null;
  }

  resetForOpen(path: string, fingerprint: DocumentFingerprint, revision: number): void
  {
    this.canonicalPathValue = path;
    this.fingerprintValue = fingerprint;
    this.persistedRevisionValue = revision;
    this.conflictPaused = false;
    this.lastErrorValue = null;
  }

  restore(canonicalPath: string | null): void
  {
    this.canonicalPathValue = canonicalPath;
    this.fingerprintValue = null;
    this.persistedRevisionValue = 0;
    this.conflictPaused = false;
    this.lastErrorValue = null;
  }

  notePathChanged(path: string, fingerprint: DocumentFingerprint, revision: number): void
  {
    this.canonicalPathValue = path;
    this.fingerprintValue = fingerprint;
    this.persistedRevisionValue = revision;
    this.conflictPaused = false;
    this.lastErrorValue = null;
  }

  status(currentRevision: number): PersistenceStatus
  {
    if (this.conflictPaused) {
      return "external-conflict";
    }

    if (this.inFlightCount > 0) {
      return "saving";
    }

    if (this.lastErrorValue !== null && currentRevision > this.persistedRevisionValue) {
      return "save-error";
    }

    if (this.canonicalPathValue === null) {
      return currentRevision > this.persistedRevisionValue ? "unsaved" : "saved";
    }

    return currentRevision > this.persistedRevisionValue ? "saving" : "saved";
  }

  notifyExternalConflict(): void
  {
    this.conflictPaused = true;
  }

  resolveExternalConflict(): void
  {
    this.conflictPaused = false;
    this.lastErrorValue = null;
  }

  clearError(): void
  {
    this.lastErrorValue = null;
  }

  recordFailure(message: string, externalConflict: boolean): void
  {
    this.lastErrorValue = message;

    if (externalConflict) {
      this.conflictPaused = true;
    }
  }

  recordPersisted(path: string, fingerprint: DocumentFingerprint, revision: number): void
  {
    this.canonicalPathValue = path;
    this.fingerprintValue = fingerprint;
    this.persistedRevisionValue = revision;
    this.lastErrorValue = null;
  }

  runExclusive<T>(task: () => Promise<T>): Promise<T>
  {
    const next = this.chain.then(async () => {
      this.inFlightCount += 1;

      try {
        return await task();
      } finally {
        this.inFlightCount -= 1;
      }
    });

    this.chain = next.then(() => undefined, () => undefined);

    return next;
  }

  expectedFingerprintFor(targetPath: string): DocumentFingerprint | null
  {
    return targetPath === this.canonicalPathValue ? this.fingerprintValue : null;
  }

  static isExternalConflict(error: unknown): boolean
  {
    if (error !== null && typeof error === "object" && "kind" in error) {
      return (error as { readonly kind?: unknown }).kind === "external_conflict";
    }

    const message = error instanceof Error ? error.message : String(error);

    return message.toLowerCase().includes("external conflict") || message.toLowerCase().includes("fingerprint mismatch");
  }

  static describe(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }

  static assertEchoMatches(echoed: number, captured: number): void
  {
    if (echoed !== captured) {
      throw new Error(`native save echoed revision ${echoed} for captured revision ${captured}`);
    }
  }

  static assertProjectIdStable(before: ProjectFile, after: ProjectFile): void
  {
    if ((after.id as string) !== (before.id as string)) {
      throw new Error("Save As must not change ProjectId");
    }
  }

  static assertProjectIdChanged(before: ProjectFile, after: ProjectFile): void
  {
    if ((after.id as string) === (before.id as string)) {
      throw new Error("Save As branch must change ProjectId");
    }
  }
}
