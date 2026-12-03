import type { ReactNode } from "react";

import type { ProjectEditLock } from "@/Application/Projects/ProjectFiles/Models/ProjectEditLock";

export interface EditLockProviderProps
{
  readonly lock: Pick<ProjectEditLock, "state" | "subscribe">;
  readonly children: ReactNode;
}
