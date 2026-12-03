import type { RecoveryRecord } from "@/Application/Ports/Interfaces/RecoveryRecord";
import type { RecoveryScan } from "@/Application/Ports/Interfaces/RecoveryScan";
import type { RetentionReport } from "@/Application/Ports/Interfaces/RetentionReport";

export interface RecoveryPort
{
  writeRecovery(record: RecoveryRecord): Promise<void>;
  listRecovery(): Promise<RecoveryScan>;
  retireRecovery(documentId: string): Promise<void>;
  deleteRecovery(documentId: string): Promise<void>;
  runRetention(): Promise<RetentionReport>;
}
