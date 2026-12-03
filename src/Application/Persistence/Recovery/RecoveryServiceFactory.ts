import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";
import type { RecoveryPort } from "@/Application/Ports/Interfaces/RecoveryPort";
import type { RecoveryRecord } from "@/Application/Ports/Interfaces/RecoveryRecord";

import { RECOVERY_SNAPSHOT_DEBOUNCE_MS } from "../Config/RecoveryDefaults";
import type { RecoveryOffer } from "../Interfaces/RecoveryOffer";
import type { RecoveryService } from "../Interfaces/RecoveryService";
import type { RecoveryServiceOptions } from "../Interfaces/RecoveryServiceOptions";
import type { RecoverySnapshotInput } from "../Interfaces/RecoverySnapshotInput";

// A stale record is never offered again: the native retire first rewrites it with equal revisions, which can never look newer.
export class RecoveryServiceFactory
{
  static create(port: RecoveryPort, options: RecoveryServiceOptions = {}): RecoveryService
  {
    const debounceMs = options.debounceMs ?? RECOVERY_SNAPSHOT_DEBOUNCE_MS;

    const pending = new Map<
      string,
      { timer: ReturnType<typeof setTimeout>; input: RecoverySnapshotInput }
    >();

    function writeSnapshot(input: RecoverySnapshotInput): Promise<void>
    {
      const record: RecoveryRecord = {
        schema: 1,
        documentId: input.documentId,
        canonicalPath: input.canonicalPath,
        revision: input.revision,
        persistedRevision: input.persistedRevision,
        savedAt: input.savedAt,
        snapshotAt: new Date().toISOString(),
        manifest: input.manifest,
        artwork: input.artwork,
        preview: input.preview,
        references: input.references,
      };

      return port.writeRecovery(record);
    }

    function cancelPendingSnapshot(documentId: string): void
    {
      const existing = pending.get(documentId);

      if (existing === undefined) {
        return;
      }

      clearTimeout(existing.timer);
      pending.delete(documentId);
    }

    return {
      async scan()
      {
        const scan = await port.listRecovery();
        const offers: RecoveryOffer[] = [];
        const staleRecords: RecoveryRecord[] = [];

        for (const record of scan.records) {
          const newerThanPersisted = record.revision > record.persistedRevision;

          if (newerThanPersisted) {
            offers.push({ record, newerThanPersisted });
          } else {
            staleRecords.push(record);
          }
        }

        return { offers, staleRecords, diagnostics: scan.diagnostics };
      },

      scheduleSnapshot(input)
      {
        const existing = pending.get(input.documentId);
        const effective = existing !== undefined && input.revision < existing.input.revision ? existing.input : input;

        if (existing !== undefined) {
          clearTimeout(existing.timer);
        }

        const timer = setTimeout(() => {
          pending.delete(input.documentId);

          void writeSnapshot(effective).catch((error) => {
            StructuredLoggerFactory.applicationLogger.error("document.recovery.snapshot-failed", error, { documentId: input.documentId });
            console.warn("[nosvg] recovery snapshot failed:", RecoveryServiceFactory.messageOf(error));
          });
        }, debounceMs);

        pending.set(input.documentId, { timer, input: effective });
      },

      async flushSnapshot(documentId)
      {
        const existing = pending.get(documentId);

        if (existing === undefined) {
          return;
        }

        clearTimeout(existing.timer);
        pending.delete(documentId);
        await writeSnapshot(existing.input);
      },

      async retire(documentId)
      {
        cancelPendingSnapshot(documentId);
        await port.retireRecovery(documentId);
      },

      async discard(documentId)
      {
        cancelPendingSnapshot(documentId);
        await port.deleteRecovery(documentId);
      },

      async runRetention()
      {
        return port.runRetention();
      },
    };
  }

  private static messageOf(error: unknown): string
  {
    return error instanceof Error ? error.message : String(error);
  }
}
