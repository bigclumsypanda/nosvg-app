import type { RefObject } from "react";

import type { AgentFocusListener } from "@/Application/Agents/Focus/Types/AgentFocusListener";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { McpServices } from "@/Application/Mcp/Interfaces/McpServices";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { ProjectAgentResourcesService } from "@/Application/Projects/Interfaces/ProjectAgentResourcesService";
import type { ProjectEditLock } from "@/Application/Projects/ProjectFiles/Models/ProjectEditLock";
import type { PiAppRuntime } from "@/Application/Providers/Pi/Interfaces/PiAppRuntime";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { PackWorkspaceState } from "@/Views/Hooks/Editor/usePackWorkspace";
import type { WorkspaceFilesController } from "@/Views/Hooks/Files/Interfaces/WorkspaceFilesController";

export interface AgentRuntimesInput
{
  readonly bridge: NativeBridge;
  readonly piRuntime: PiAppRuntime;
  readonly homeService: HomeService;
  readonly mcpServices: McpServices;
  readonly editorSessionRef: RefObject<EditorSession | null>;
  readonly workspaceRef: RefObject<PackWorkspaceState>;
  readonly selectedLayerIdsRef: RefObject<readonly string[]>;
  readonly agentResourcesRef: RefObject<ProjectAgentResourcesService | null>;
  readonly scopedChatStoreRef: RefObject<ScopedChatStore>;
  readonly workspaceFilesRef: RefObject<WorkspaceFilesController>;
  readonly onAgentFocus: AgentFocusListener;
  readonly editLock: ProjectEditLock;
  readonly activePackId: string | null;
  readonly selectPack: (packId: string) => void;
  readonly showProject: (opened: { readonly project: ProjectFile; readonly path: string | null }) => void;
}
