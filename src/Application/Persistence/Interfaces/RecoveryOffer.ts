import type { RecoveryRecord } from "@/Application/Ports/Interfaces/RecoveryRecord";

export interface RecoveryOffer
{
  readonly record: RecoveryRecord;
  readonly newerThanPersisted: boolean;
}
