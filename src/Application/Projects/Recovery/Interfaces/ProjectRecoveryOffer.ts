import type { ProjectRecoveryMeta } from "./ProjectRecoveryMeta";

export interface ProjectRecoveryOffer
{
  readonly meta: ProjectRecoveryMeta;
  readonly newerThanPersisted: boolean;
}
