import type { AppUpdateRelease } from "@/Application/Ports/Interfaces/AppUpdateRelease";

import type { AppUpdateAction } from "../Types/AppUpdateAction";
import type { AppUpdateTone } from "../Types/AppUpdateTone";
import type { AppUpdateText } from "./AppUpdateText";

export interface AppUpdateStatusView
{
  readonly tone: AppUpdateTone;
  readonly title: AppUpdateText;
  readonly detail: AppUpdateText | null;
  readonly progress?: number | null;
  readonly actions: readonly AppUpdateAction[];
  readonly release: AppUpdateRelease | null;
}
