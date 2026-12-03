import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";
import type { ProjectRecoveryPort } from "@/Application/Ports/Interfaces/ProjectRecoveryPort";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";
import { PROJECT_RECOVERY_CONFIG } from "../Config/ProjectRecoveryConfig";
import type { ProjectRecoveryService } from "../Interfaces/ProjectRecoveryService";
import type { ProjectRecoverySnapshotInput } from "../Interfaces/ProjectRecoverySnapshotInput";

export class ProjectRecoveryServiceFactory
{
  static create(port: ProjectRecoveryPort, timings?: { readonly snapshotDebounceMs?: number }): ProjectRecoveryService
  {
    const debounceMs = timings?.snapshotDebounceMs ?? PROJECT_RECOVERY_CONFIG.snapshotDebounceMs;
    const pending = new Map<ProjectId, { timer: ReturnType<typeof setTimeout>; input: ProjectRecoverySnapshotInput }>();
    // retire awaits this write (and its follow-up): an in-flight write would recreate the snapshot after deletion.
    const inFlight = new Map<ProjectId, Promise<void>>();
    const followUp = new Map<ProjectId, ProjectRecoverySnapshotInput>();

    async function runSnapshot(projectId: ProjectId, input: ProjectRecoverySnapshotInput): Promise<void>
    {
      try {
        await port.writeProjectRecovery(input);
      } catch (error) {
        StructuredLoggerFactory.applicationLogger.error("project.recovery.snapshot-failed", error, { projectId });
        console.warn("[nosvg] project recovery snapshot failed:", error instanceof Error ? error.message : String(error));
      }

      const next = followUp.get(projectId);
      followUp.delete(projectId);

      if (next === undefined) {
        inFlight.delete(projectId);

        return;
      }

      inFlight.set(projectId, runSnapshot(projectId, next));
      await inFlight.get(projectId);
    }

    function writeSnapshot(input: ProjectRecoverySnapshotInput): Promise<void>
    {
      const projectId = input.project.id;
      const running = inFlight.get(projectId);

      if (running !== undefined) {
        const existing = followUp.get(projectId);
        followUp.set(projectId, existing === undefined || input.revision > existing.revision ? input : existing);

        return running;
      }

      const run = runSnapshot(projectId, input);
      inFlight.set(projectId, run);

      return run;
    }

    return {
      async scan()
      {
        const scan = await port.listProjectRecovery();

        const offers = scan.records
          .filter((meta) => meta.revision > meta.persistedRevision)
          .map((meta) => ({ meta, newerThanPersisted: true }));

        return { offers, diagnostics: scan.diagnostics };
      },

      async open(projectId)
      {
        return port.openProjectRecovery(projectId);
      },

      scheduleSnapshot(input)
      {
        const projectId = input.project.id;
        const existing = pending.get(projectId);
        const effective = existing !== undefined && input.revision < existing.input.revision ? existing.input : input;

        if (existing !== undefined) {
          clearTimeout(existing.timer);
        }

        const timer = setTimeout(() => {
          pending.delete(projectId);
          void writeSnapshot(effective);
        }, debounceMs);

        pending.set(projectId, { timer, input: effective });
      },

      async flushSnapshot(projectId)
      {
        const existing = pending.get(projectId);

        if (existing === undefined) {
          return;
        }

        clearTimeout(existing.timer);
        pending.delete(projectId);
        await writeSnapshot(existing.input);
      },

      async retire(projectId, persistedRevision)
      {
        const queued = pending.get(projectId);

        if (queued !== undefined && queued.input.revision <= persistedRevision) {
          clearTimeout(queued.timer);
          pending.delete(projectId);
        }

        const queuedFollowUp = followUp.get(projectId);

        if (queuedFollowUp !== undefined && queuedFollowUp.revision <= persistedRevision) {
          followUp.delete(projectId);
        }

        const running = inFlight.get(projectId);

        if (running !== undefined) {
          await running;
        }

        await port.retireProjectRecovery(projectId, persistedRevision);
      },

      async discard(projectId)
      {
        const queued = pending.get(projectId);

        if (queued !== undefined) {
          clearTimeout(queued.timer);
          pending.delete(projectId);
        }

        followUp.delete(projectId);

        const running = inFlight.get(projectId);

        if (running !== undefined) {
          await running;
        }

        await port.deleteProjectRecovery(projectId);
      },

      async runRetention()
      {
        return port.runProjectRecoveryRetention();
      },
    };
  }
}
