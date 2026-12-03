import type { RecoveryRecord } from "@/Application/Ports/Interfaces/RecoveryRecord";

export interface RecoveryScan
{
  readonly records: readonly RecoveryRecord[];
  readonly diagnostics: readonly string[];
}
