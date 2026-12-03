import type { AgentSkillsService } from "@/Application/AgentLibrary/Interfaces/AgentSkillsService";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { ProjectMcpService } from "@/Application/Mcp/Interfaces/ProjectMcpService";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PiAppRuntime } from "@/Application/Providers/Pi/Interfaces/PiAppRuntime";
import type { AgentSetupStatus } from "@/Views/Models/App/Interfaces/AgentSetupStatus";
import type { AppRailMode } from "@/Views/Models/App/Interfaces/AppRailMode";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";

import type { OpenProjectFileState } from "./EditorSessionTransition";

export interface AppShellMainContentProps
{
  readonly homeService: HomeService;
  readonly bridge: NativeBridge;
  readonly piRuntime: PiAppRuntime;
  readonly mcpServer: McpServerController;
  readonly agentSetup: AgentSetupStatus;
  readonly railMode: AppRailMode;
  readonly librarySkills: AgentSkillsService;
  readonly libraryMcp: ProjectMcpService;
  readonly onProjectFileOpened: (outcome: OpenProjectFileState) => void;
}
