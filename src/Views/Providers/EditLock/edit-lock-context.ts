import { createContext, useContext } from "react";

import { PROJECT_EDIT_UNLOCKED } from "@/Application/Projects/ProjectFiles/Config/ProjectEditLockConfig";
import type { ProjectEditLockState } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectEditLockState";

export const EditLockContext = createContext<ProjectEditLockState>(PROJECT_EDIT_UNLOCKED);

export function useEditLock(): ProjectEditLockState
{
  return useContext(EditLockContext);
}
