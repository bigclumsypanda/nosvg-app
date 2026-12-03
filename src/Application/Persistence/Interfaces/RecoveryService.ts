import type { RetentionReport } from "@/Application/Ports/Interfaces/RetentionReport";

import type { RecoveryScanResult } from "./RecoveryScanResult";
import type { RecoverySnapshotInput } from "./RecoverySnapshotInput";

export interface RecoveryService
{
  scan(): Promise<RecoveryScanResult>;
  scheduleSnapshot(input: RecoverySnapshotInput): void;
  flushSnapshot(documentId: string): Promise<void>;
  retire(documentId: string): Promise<void>;
  discard(documentId: string): Promise<void>;
  runRetention(): Promise<RetentionReport>;
}
