import type { AppUpdateInstallMode } from "../Types/AppUpdateInstallMode";

export interface AppUpdateRelease
{
  readonly version: string;
  readonly notes: string | null;
  readonly publishedAt: string | null;
  readonly installMode: AppUpdateInstallMode;
}
