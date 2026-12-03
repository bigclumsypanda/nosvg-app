import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

import type { PendingWorkspaceFileUpload } from "./PendingWorkspaceFileUpload";

export interface WorkspaceFileSink
{
  add(uploads: readonly PendingWorkspaceFileUpload[]): Promise<readonly (WorkspaceFile | null)[]>;
}
