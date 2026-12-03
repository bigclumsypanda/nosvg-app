import type { RecoveryRecord } from "@/Application/Ports/Interfaces/RecoveryRecord";

import type { RecoveryOffer } from "./RecoveryOffer";

export interface RecoveryScanResult
{
  readonly offers: readonly RecoveryOffer[];
  readonly staleRecords: readonly RecoveryRecord[];
  readonly diagnostics: readonly string[];
}
