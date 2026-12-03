import { PROJECT_AUTOSAVE_CONFIG } from "../Config/ProjectAutosaveConfig";
import type { ProjectAutosaveDependencies } from "../Interfaces/ProjectAutosaveDependencies";
import type { ProjectAutosaveTimings } from "../Interfaces/ProjectAutosaveTimings";
import type { PersistenceStatus } from "../Types/PersistenceStatus";
import { ProjectFilePersistence } from "./ProjectFilePersistence";

export class ProjectAutosaveCoordinator
{
  private readonly dependencies: ProjectAutosaveDependencies;
  private readonly idleDebounceMs: number;
  private readonly maxDirtyLatencyMs: number;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private maxLatencyTimer: ReturnType<typeof setTimeout> | null = null;
  private activeRun: Promise<void> | null = null;
  private inFlightRevision: number | null = null;
  private pendingRevision: number | null = null;
  private conflictPaused = false;
  private lastError: string | null = null;
  private disposed = false;

  constructor(dependencies: ProjectAutosaveDependencies, timings?: ProjectAutosaveTimings)
  {
    this.dependencies = dependencies;
    this.idleDebounceMs = timings?.idleDebounceMs ?? PROJECT_AUTOSAVE_CONFIG.idleDebounceMs;
    this.maxDirtyLatencyMs = timings?.maxDirtyLatencyMs ?? PROJECT_AUTOSAVE_CONFIG.maxDirtyLatencyMs;
  }

  get status(): PersistenceStatus
  {
    if (this.conflictPaused) {
      return "external-conflict";
    }

    if (this.lastError !== null && !this.isDirty()) {
      return "saved";
    }

    if (this.lastError !== null) {
      return "save-error";
    }

    if (this.inFlightRevision !== null || this.debounceTimer !== null) {
      return "saving";
    }

    if (this.dependencies.canonicalPath() === null) {
      return this.isDirty() ? "unsaved" : "saved";
    }

    return this.isDirty() ? "saving" : "saved";
  }

  get lastFailure(): string | null
  {
    return this.lastError;
  }

  get hasPendingSave(): boolean
  {
    return this.debounceTimer !== null || this.inFlightRevision !== null || this.pendingRevision !== null;
  }

  notifyRevision(revision: number): void
  {
    if (this.disposed) {
      return;
    }

    if (revision <= this.dependencies.persistedRevision()) {
      return;
    }

    if (revision <= (this.inFlightRevision ?? -1)) {
      return;
    }

    this.lastError = null;

    if (this.conflictPaused) {
      return;
    }

    if (this.dependencies.canonicalPath() === null) {
      return;
    }

    if (this.inFlightRevision !== null) {
      this.pendingRevision = revision;

      return;
    }

    this.pendingRevision = revision;
    this.scheduleLocked();
  }

  async flush(): Promise<void>
  {
    if (this.disposed) {
      return;
    }

    this.clearTimers();

    if (this.conflictPaused) {
      return;
    }

    if (this.activeRun !== null) {
      await this.activeRun;
    }

    if (this.disposed || this.conflictPaused) {
      return;
    }

    const revision = this.dependencies.currentRevision();

    if (revision <= this.dependencies.persistedRevision()) {
      this.pendingRevision = null;

      return;
    }

    if (this.dependencies.canonicalPath() === null) {
      return;
    }

    this.pendingRevision = revision;
    await this.runTracked();
  }

  notifyExternalConflict(): void
  {
    this.conflictPaused = true;
    this.clearTimers();
    this.pendingRevision = null;
  }

  resolveExternalConflict(): void
  {
    if (!this.conflictPaused) {
      return;
    }

    this.conflictPaused = false;
    this.lastError = null;
    const revision = this.dependencies.currentRevision();

    if (revision > this.dependencies.persistedRevision() && this.dependencies.canonicalPath() !== null) {
      this.pendingRevision = revision;
      this.scheduleLocked();
    }
  }

  notifyPathChanged(): void
  {
    this.lastError = null;

    if (this.conflictPaused) {
      return;
    }

    if (this.disposed) {
      return;
    }

    if (this.dependencies.canonicalPath() === null) {
      this.clearTimers();
      this.pendingRevision = null;

      return;
    }

    const revision = this.dependencies.currentRevision();

    if (revision > this.dependencies.persistedRevision()) {
      this.pendingRevision = revision;
      this.scheduleLocked();
    }
  }

  notifyManualSave(): void
  {
    this.lastError = null;
    this.pendingRevision = null;
    this.clearTimers();
  }

  dispose(): void
  {
    this.disposed = true;
    this.clearTimers();
    this.inFlightRevision = null;
    this.pendingRevision = null;
  }

  private isDirty(): boolean
  {
    return this.dependencies.currentRevision() > this.dependencies.persistedRevision();
  }

  private scheduleLocked(): void
  {
    if (this.disposed || this.conflictPaused) {
      return;
    }

    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    if (this.maxLatencyTimer === null) {
      this.maxLatencyTimer = setTimeout(() => {
        this.maxLatencyTimer = null;
        this.debounceTimer = null;
        void this.runTracked();
      }, this.maxDirtyLatencyMs);
    }

    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;

      if (this.maxLatencyTimer !== null) {
        clearTimeout(this.maxLatencyTimer);
        this.maxLatencyTimer = null;
      }

      void this.runTracked();
    }, this.idleDebounceMs);
  }

  private runTracked(): Promise<void>
  {
    const run = this.runCaptured();
    this.activeRun = run;

    return run.finally(() => {
      if (this.activeRun === run) {
        this.activeRun = null;
      }

      if (!this.disposed) {
        this.dependencies.onSettled?.();
      }
    });
  }

  private clearTimers(): void
  {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    if (this.maxLatencyTimer !== null) {
      clearTimeout(this.maxLatencyTimer);
      this.maxLatencyTimer = null;
    }
  }

  private async runCaptured(): Promise<void>
  {
    if (this.disposed || this.conflictPaused) {
      return;
    }

    if (this.inFlightRevision !== null) {
      return;
    }

    const captured = this.pendingRevision ?? this.dependencies.currentRevision();
    this.pendingRevision = null;

    if (captured <= this.dependencies.persistedRevision()) {
      await this.followUpWhenDirty();

      return;
    }

    if (this.dependencies.canonicalPath() === null) {
      return;
    }

    this.inFlightRevision = captured;

    try {
      await this.dependencies.saveRevision(captured);
      this.lastError = null;
    } catch (error) {
      this.pendingRevision = this.dependencies.currentRevision() > this.dependencies.persistedRevision() ? this.dependencies.currentRevision() : null;

      if (ProjectFilePersistence.isExternalConflict(error)) {
        this.notifyExternalConflict();

        return;
      }

      this.lastError = error instanceof Error ? error.message : String(error);

      return;
    } finally {
      this.inFlightRevision = null;
    }

    await this.followUpWhenDirty();
  }

  private async followUpWhenDirty(): Promise<void>
  {
    if (this.disposed || this.conflictPaused) {
      return;
    }

    const newest = this.pendingRevision ?? (this.isDirty() ? this.dependencies.currentRevision() : null);
    this.pendingRevision = null;

    if (newest === null || newest <= this.dependencies.persistedRevision()) {
      return;
    }

    if (this.dependencies.canonicalPath() === null) {
      return;
    }

    this.pendingRevision = newest;
    this.clearTimers();
    await this.runTracked();
  }
}
