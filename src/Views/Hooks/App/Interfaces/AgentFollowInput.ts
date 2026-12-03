import type { RefObject } from "react";

import type { PackWorkspaceState } from "@/Views/Hooks/Editor/usePackWorkspace";

export interface AgentFollowInput
{
  readonly workspaceRef: RefObject<PackWorkspaceState>;
  readonly showCanvas: () => void;
}
