import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";
import { DocumentStoreError } from "@/Application/Errors/DocumentStoreError";
import type { ProjectFilePort } from "@/Application/Ports/Interfaces/ProjectFilePort";
import type { ProjectRecoveryPort } from "@/Application/Ports/Interfaces/ProjectRecoveryPort";
import type { ProjectRecoveryService } from "@/Application/Projects/Recovery/Interfaces/ProjectRecoveryService";
import { ProjectRecoveryServiceFactory } from "@/Application/Projects/Recovery/Models/ProjectRecoveryServiceFactory";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { ProjectIdFactory } from "@/Domain/Project/Models/ProjectIdFactory";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";
import type { OpenedProjectPreparer } from "../Interfaces/OpenedProjectPreparer";
import type { OpenProjectFileService } from "../Interfaces/OpenProjectFileService";
import type { ProjectAutosaveTimings } from "../Interfaces/ProjectAutosaveTimings";
import type { ProjectRevisionListener } from "../Interfaces/ProjectRevisionListener";
import type { ProjectSaveAsOptions } from "../Interfaces/ProjectSaveAsOptions";
import type { PersistenceStatus } from "../Types/PersistenceStatus";
import { ProjectAutosaveCoordinator } from "./ProjectAutosaveCoordinator";
import { ProjectBranchNamer } from "./ProjectBranchNamer";
import { ProjectFilePersistence } from "./ProjectFilePersistence";
import { ProjectFileSerializer } from "./ProjectFileSerializer";
import { ProjectLibraryPlacement } from "./ProjectLibraryPlacement";
import { ProjectParameterIdRepair } from "./ProjectParameterIdRepair";
import { ProjectTransactionCoordinator } from "./ProjectTransactionCoordinator";
import { SavedProjectFiles } from "./SavedProjectFiles";

export class ProjectFileServiceFactory
{
  static create(port: ProjectFilePort, recoveryPort?: ProjectRecoveryPort | null, timings?: ProjectAutosaveTimings, preparer?: OpenedProjectPreparer): OpenProjectFileService
  {
    let coordinator: ProjectTransactionCoordinator | null = null;
    const library = new ProjectLibraryPlacement((name) => port.reserveLibraryProjectPath(name));
    const persistence = new ProjectFilePersistence();
    const listeners = new Set<ProjectRevisionListener>();
    const recovery = recoveryPort == null ? null : ProjectRecoveryServiceFactory.create(recoveryPort);

    const autosave = new ProjectAutosaveCoordinator({
      currentRevision: () => coordinator?.revision ?? 0,
      persistedRevision: () => persistence.persistedRevision,
      canonicalPath: () => persistence.canonicalPath,
      saveRevision: (revision) => saveCaptured(revision),
      onSettled: () => emitPersistence(),
    }, timings);

    function notify(event: Parameters<ProjectRevisionListener>[0]): void
    {
      for (const listener of listeners) {
        try {
          listener(event);
        } catch (error) {
          console.error("[nosvg] project service listener failed:", error);
        }
      }
    }

    function emitPersistence(): void
    {
      const revision = coordinator?.revision ?? 0;
      notify({ revision, status: combinedStatus(), type: "project-persistence" });
    }

    function combinedStatus(): PersistenceStatus
    {
      if (persistence.externalConflict) {
        return "external-conflict";
      }

      const auto = autosave.status;

      if (auto === "external-conflict") {
        return "external-conflict";
      }

      if (persistence.saving) {
        return "saving";
      }

      const revision = coordinator?.revision ?? 0;

      if (persistence.lastError !== null && revision > persistence.persistedRevision) {
        return "save-error";
      }

      if (auto === "saving") {
        return "saving";
      }

      return auto;
    }

    async function runPersistence(task: () => Promise<void>): Promise<void>
    {
      try {
        await persistence.runExclusive(task);
      } finally {
        emitPersistence();
      }
    }

    function track(coordinatorValue: ProjectTransactionCoordinator): void
    {
      coordinatorValue.subscribe((event) => {
        notify(event as Parameters<ProjectRevisionListener>[0]);

        if ((event as { readonly type?: string }).type === "project-revision") {
          const revision = (event as { readonly revision: number }).revision;
          autosave.notifyRevision(revision);
          scheduleRecovery();
          emitPersistence();
        }
      });
    }

    function scheduleRecovery(): void
    {
      if (recovery === null || coordinator === null) {
        return;
      }

      recovery.scheduleSnapshot({
        project: coordinator.state,
        revision: coordinator.revision,
        persistedRevision: persistence.persistedRevision,
        canonicalPath: persistence.canonicalPath,
      });
    }

    async function retireRecovery(): Promise<void>
    {
      if (recovery === null || coordinator === null) {
        return;
      }

      try {
        await recovery.retire(coordinator.state.id, persistence.persistedRevision);
      } catch (error) {
        console.warn("[nosvg] project recovery retire failed:", error instanceof Error ? error.message : String(error));
      }
    }

    async function discardRecovery(projectId: ProjectId): Promise<void>
    {
      if (recovery === null) {
        return;
      }

      try {
        await recovery.discard(projectId);
      } catch (error) {
        console.warn("[nosvg] project recovery discard failed:", error instanceof Error ? error.message : String(error));
      }
    }

    async function saveCaptured(captured: number): Promise<void>
    {
      const active = coordinator;

      if (active === null) {
        return;
      }

      if (persistence.canonicalPath === null) {
        return;
      }

      const persistedBeforeQueueing = persistence.persistedRevision;

      await runPersistence(async () => {
        if (persistence.persistedRevision > persistedBeforeQueueing && captured <= persistence.persistedRevision) {
          return;
        }

        const revisionToSave = ProjectParameterIdRepair.healAndReport(active);
        const snapshot = active.state;
        const target = persistence.canonicalPath;

        if (target === null) {
          return;
        }

        emitPersistence();

        try {
          const result = await port.saveProjectFile({
            expectedFingerprint: persistence.fingerprint,
            path: target,
            project: snapshot,
            revision: revisionToSave,
          });

          ProjectFilePersistence.assertEchoMatches(result.revision, revisionToSave);
          persistence.recordPersisted(result.path, result.fingerprint, revisionToSave);
          autosave.notifyManualSave();
          notify({ path: result.path, revision: revisionToSave, type: "project-persisted", ...SavedProjectFiles.missing(result) });
          emitPersistence();
          await retireRecovery();
        } catch (error) {
          recordSaveFailure(error);
          throw error;
        }
      });
    }

    function recordSaveFailure(error: unknown): void
    {
      const external = ProjectFilePersistence.isExternalConflict(error);

      persistence.recordFailure(ProjectFilePersistence.describe(error), external);

      StructuredLoggerFactory.applicationLogger.error("project.save.failed", error, {
        externalConflict: external,
        ...(error instanceof DocumentStoreError && error.issues !== undefined ? { issues: error.issues.slice(0, 10).map((issue) => `${issue.location}: ${issue.message}`) } : {}),
      });

      if (external) {
        autosave.notifyExternalConflict();
      }

      emitPersistence();
    }

    async function firstSave(targetPath: string): Promise<{ readonly path: string; readonly revision: number }>
    {
      const active = coordinator;

      if (active === null) {
        throw new Error("no open project");
      }

      const before = active.state;
      const revision = active.revision;

      await runPersistence(async () => {
        const expected = persistence.expectedFingerprintFor(targetPath);

        try {
          const result = await port.saveProjectFile({
            expectedFingerprint: expected,
            path: targetPath,
            project: before,
            revision,
          });

          ProjectFilePersistence.assertEchoMatches(result.revision, revision);
          ProjectFilePersistence.assertProjectIdStable(before, active.state);
          persistence.notePathChanged(result.path, result.fingerprint, revision);
          autosave.resolveExternalConflict();
          autosave.notifyPathChanged();
          autosave.notifyManualSave();
          notify({ path: result.path, revision, type: "project-persisted", ...SavedProjectFiles.missing(result) });
          emitPersistence();
          await retireRecovery();
        } catch (error) {
          recordSaveFailure(error);
          throw error;
        }
      });

      const path = persistence.canonicalPath;

      if (path === null) {
        throw new Error("Save As did not establish a canonical path");
      }

      return { path, revision: persistence.persistedRevision };
    }

    async function branchSave(targetPath: string): Promise<{ readonly path: string; readonly revision: number; readonly branchedFrom: ProjectId }>
    {
      const active = coordinator;

      if (active === null) {
        throw new Error("no open project");
      }

      ProjectParameterIdRepair.healAndReport(active);

      const captured = active.revision;
      const original = active.state;
      const rawName = ProjectBranchNamer.nameFromPath(targetPath);

      const branch: ProjectFile = {
        ...original,
        id: ProjectIdFactory.create(),
        name: rawName.length === 0 ? original.name : rawName,
        updatedAt: new Date().toISOString(),
      };

      const sourcePath = persistence.canonicalPath;

      await runPersistence(async () => {
        const expected = persistence.expectedFingerprintFor(targetPath);

        try {
          const result = await port.saveProjectFile({
            expectedFingerprint: expected,
            path: targetPath,
            project: branch,
            revision: captured,
            sourcePath,
          });

          ProjectFilePersistence.assertEchoMatches(result.revision, captured);
          ProjectFilePersistence.assertProjectIdChanged(original, branch);
          active.rebind({ id: branch.id, name: branch.name, updatedAt: branch.updatedAt });
          persistence.notePathChanged(result.path, result.fingerprint, captured);
          autosave.resolveExternalConflict();
          autosave.notifyPathChanged();
          autosave.notifyManualSave();
          notify({ path: result.path, revision: captured, type: "project-persisted", ...SavedProjectFiles.missing(result) });
          notify({ id: branch.id, path: result.path, previousId: original.id, revision: captured, type: "project-branched" });
          emitPersistence();
          await discardRecovery(original.id);
        } catch (error) {
          recordSaveFailure(error);
          throw error;
        }
      });

      const path = persistence.canonicalPath;

      if (path === null) {
        throw new Error("Save As did not establish a canonical path");
      }

      return { path, revision: persistence.persistedRevision, branchedFrom: original.id };
    }

    function placeInLibrary(): void
    {
      const active = coordinator;

      if (active !== null && persistence.canonicalPath === null) {
        library.place(active.state.name, () => coordinator === active && persistence.canonicalPath === null, firstSave);
      }
    }

    return {
      createProject(name?: string): ProjectFile
      {
        const project = ProjectFileFactory.create(name === undefined ? {} : { name });
        coordinator = new ProjectTransactionCoordinator(project);
        track(coordinator);
        persistence.resetForNew();
        autosave.notifyPathChanged();
        emitPersistence();
        placeInLibrary();

        return coordinator.state;
      },

      stageProject(project: ProjectFile): ProjectFile
      {
        coordinator = new ProjectTransactionCoordinator(project);
        track(coordinator);
        persistence.resetForNew();
        autosave.notifyPathChanged();
        emitPersistence();
        placeInLibrary();

        return coordinator.state;
      },

      restoreRecovery(project: ProjectFile, canonicalPath: string | null, _persistedRevision: number): ProjectFile
      {
        coordinator = new ProjectTransactionCoordinator(project);
        track(coordinator);
        persistence.restore(canonicalPath);
        autosave.notifyPathChanged();
        scheduleRecovery();
        emitPersistence();
        placeInLibrary();

        return coordinator.state;
      },

      async openProject(path: string): Promise<ProjectFile>
      {
        const opened = await port.openProjectFile(path);
        ProjectFileSerializer.assertRoundTrips(opened.project, opened.project.updatedAt);
        const project = preparer === undefined ? opened.project : await preparer.prepare(opened.project);
        coordinator = new ProjectTransactionCoordinator(project);
        track(coordinator);
        persistence.resetForOpen(opened.path, opened.fingerprint, coordinator.revision);
        autosave.notifyPathChanged();
        autosave.notifyManualSave();
        emitPersistence();

        return coordinator.state;
      },

      async saveProject(): Promise<{ readonly path: string; readonly revision: number }>
      {
        if (coordinator === null) {
          throw new Error("no open project");
        }

        if (persistence.canonicalPath === null) {
          throw new Error("project has no saved path; use Save As first");
        }

        const revision = coordinator.revision;
        await saveCaptured(revision);

        const path = persistence.canonicalPath;

        if (path === null) {
          throw new Error("project has no saved path; use Save As first");
        }

        return { path, revision: persistence.persistedRevision };
      },

      async saveProjectAs(options?: ProjectSaveAsOptions): Promise<{ readonly path: string; readonly revision: number; readonly branchedFrom?: ProjectId } | null>
      {
        const active = coordinator;

        if (active === null) {
          throw new Error("no open project");
        }

        const branching = persistence.canonicalPath !== null;
        const current = active.state;
        const suggested = options?.suggestedName ?? (branching ? ProjectBranchNamer.suggestedName(current.name) : current.name);
        const picked = options?.path === undefined ? await port.pickSaveProjectFile({ suggestedName: suggested }) : { path: options.path };

        if (picked === null) {
          return null;
        }

        if (branching) {
          return branchSave(picked.path);
        }

        return firstSave(picked.path);
      },

      get revision(): number
      {
        return coordinator?.revision ?? 0;
      },

      get persistedRevision(): number
      {
        return persistence.persistedRevision;
      },

      persistenceStatus(): PersistenceStatus
      {
        return combinedStatus();
      },

      lastSaveError(): string | null
      {
        return persistence.lastError ?? autosave.lastFailure;
      },

      async flushAutosave(): Promise<void>
      {
        await library.settled();
        await autosave.flush();
        emitPersistence();
      },

      hasExternalConflict(): boolean
      {
        return persistence.externalConflict;
      },

      resolveExternalConflict(): void
      {
        persistence.resolveExternalConflict();
        autosave.resolveExternalConflict();
        emitPersistence();
      },

      subscribe(listener: ProjectRevisionListener): () => void
      {
        listeners.add(listener);

        return () => {
          listeners.delete(listener);
        };
      },

      coordinator(): ProjectTransactionCoordinator | null
      {
        return coordinator;
      },

      canonicalPath(): string | null
      {
        return persistence.canonicalPath;
      },

      current(): ProjectFile | null
      {
        return coordinator?.state ?? null;
      },

      projectRecovery(): ProjectRecoveryService | null
      {
        return recovery;
      },
    };
  }
}
