import type { AppUpdateState } from "../Types/AppUpdateState";

export interface AppUpdateSnapshot
{
  readonly state: AppUpdateState;
  readonly automatic: boolean;
  readonly lastCheckedAt: number | null;
}
