import type { ReactNode } from "react";

import type { AgentSetupStatus } from "@/Views/Models/App/Interfaces/AgentSetupStatus";
import type { AppRailMode } from "@/Views/Models/App/Interfaces/AppRailMode";

import type { EditorWorkspacePage } from "../../Layout/Types/EditorWorkspacePage";
import type { EditorWorkspaceView } from "../../Layout/Types/EditorWorkspaceView";

export interface EditorWorkspaceSlot
{
  readonly view: EditorWorkspaceView;
  readonly onViewChange: (view: EditorWorkspaceView) => void;
  readonly pages: Readonly<Record<EditorWorkspacePage, ReactNode>>;
  readonly status?: AgentSetupStatus;
  readonly rail?: AppRailMode;
}
