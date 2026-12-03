import type { AppUpdateAction } from "../Types/AppUpdateAction";

export interface AppUpdateActions
{
  readonly run: (action: AppUpdateAction) => void;
  readonly openLink: (url: string) => void;
  readonly failedUrl: string | null;
}
