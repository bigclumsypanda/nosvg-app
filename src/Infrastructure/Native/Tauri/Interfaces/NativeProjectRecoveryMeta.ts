import type { ProjectRecoveryMeta } from "@/Application/Projects/Recovery/Interfaces/ProjectRecoveryMeta";

export interface NativeProjectRecoveryMeta extends Omit<ProjectRecoveryMeta, "canonicalPath">
{
  readonly canonicalPath?: string | null;
}
