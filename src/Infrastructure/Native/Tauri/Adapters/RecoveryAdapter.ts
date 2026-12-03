import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { RecoveryPort } from "@/Application/Ports/Interfaces/RecoveryPort";
import type { RecoveryRecord } from "@/Application/Ports/Interfaces/RecoveryRecord";
import type { RecoveryScan } from "@/Application/Ports/Interfaces/RecoveryScan";
import type { RetentionReport } from "@/Application/Ports/Interfaces/RetentionReport";
import { BinaryPayload } from "../Models/BinaryPayload";

export class RecoveryAdapter
{
  static create(): RecoveryPort
  {
    return {
      async writeRecovery(record: RecoveryRecord): Promise<void>
      {
        try {
          await invoke<void>("recovery.write", {
            request: { record: RecoveryAdapter.toBridgeRecoveryRecord(record) },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async listRecovery(): Promise<RecoveryScan>
      {
        try {
          const scan = await invoke<{
            records: readonly unknown[];
            diagnostics: readonly string[];
          }>("recovery.list", { request: {} });

          return {
            records: scan.records.map((record) => RecoveryAdapter.fromBridgeRecoveryRecord(record)),
            diagnostics: scan.diagnostics,
          };
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async retireRecovery(documentId: string): Promise<void>
      {
        try {
          await invoke<void>("recovery.retire", { request: { documentId } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async deleteRecovery(documentId: string): Promise<void>
      {
        try {
          await invoke<void>("recovery.delete", { request: { documentId } });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async runRetention(): Promise<RetentionReport>
      {
        try {
          return await invoke<RetentionReport>("recovery.retention", { request: {} });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    };
  }

  private static toBridgeRecoveryRecord(record: RecoveryRecord): Record<string, unknown>
  {
    return {
      ...record,
      preview: BinaryPayload.toArray(record.preview),
      references: BinaryPayload.toArrayMap(record.references),
    };
  }

  private static fromBridgeRecoveryRecord(value: unknown): RecoveryRecord
  {
    if (typeof value !== "object" || value === null) {
      throw new Error("malformed recovery record from the native layer");
    }

    const record = value as Record<string, unknown>;

    return {
      schema: 1,
      documentId: String(record["documentId"]),
      canonicalPath: typeof record["canonicalPath"] === "string" ? record["canonicalPath"] : null,
      revision: Number(record["revision"]),
      persistedRevision: Number(record["persistedRevision"]),
      savedAt: String(record["savedAt"]),
      snapshotAt: String(record["snapshotAt"]),
      manifest: record["manifest"] as RecoveryRecord["manifest"],
      artwork: String(record["artwork"]),
      preview: BinaryPayload.toBytes(record["preview"]),
      references: BinaryPayload.toBytesMap(record["references"]),
    };
  }
}
