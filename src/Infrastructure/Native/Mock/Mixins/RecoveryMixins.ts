import type { RecoveryRecord } from "@/Application/Ports/Interfaces/RecoveryRecord";
import type { RecoveryScan } from "@/Application/Ports/Interfaces/RecoveryScan";
import type { RetentionReport } from "@/Application/Ports/Interfaces/RetentionReport";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const recoveryMockMethods = {
  writeRecovery(this: MockNativeBridge, record: RecoveryRecord): Promise<void>
  {
    this.calls.push("writeRecovery");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.recoveryStore.set(record.documentId, record);

    return Promise.resolve();
  },

  listRecovery(this: MockNativeBridge): Promise<RecoveryScan>
  {
    this.calls.push("listRecovery");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    const records = [...this.recoveryStore.values()]
      .map((record) => ({ ...record }))
      .sort((a, b) => a.documentId.localeCompare(b.documentId));

    return Promise.resolve({ records, diagnostics: [...this.recoveryDiagnostics] });
  },

  retireRecovery(this: MockNativeBridge, documentId: string): Promise<void>
  {
    this.calls.push("retireRecovery");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.recoveryStore.delete(documentId);

    return Promise.resolve();
  },

  deleteRecovery(this: MockNativeBridge, documentId: string): Promise<void>
  {
    this.calls.push("deleteRecovery");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    this.recoveryStore.delete(documentId);

    return Promise.resolve();
  },

  async runRetention(this: MockNativeBridge): Promise<RetentionReport>
  {
    this.calls.push("runRetention");

    if (this.failWith !== undefined) {
      return Promise.reject(this.failWith);
    }

    let removed = 0;

    for (const [documentId, record] of this.recoveryStore) {
      if (record.revision <= record.persistedRevision) {
        this.recoveryStore.delete(documentId);
        removed += 1;
      }
    }

    const remaining = [...this.recoveryStore.values()].sort((a, b) => a.snapshotAt.localeCompare(b.snapshotAt));

    while (remaining.length > 64) {
      const oldest = remaining.shift();

      if (oldest !== undefined) {
        this.recoveryStore.delete(oldest.documentId);
        removed += 1;
      }
    }

    return Promise.resolve({ removed, remaining: this.recoveryStore.size });
  },

  dumpRecovery(this: MockNativeBridge): Readonly<Record<string, RecoveryRecord>>
  {
    return Object.fromEntries([...this.recoveryStore.entries()].map(([id, record]) => [id, { ...record }]));
  },
};
