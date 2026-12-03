import type { AgentFocusListener } from "@/Application/Agents/Focus/Types/AgentFocusListener";
import type { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import type { RemoteMcpManager } from "@/Application/Mcp/Interfaces/RemoteMcpManager";
import type { McpServerHostPort } from "@/Application/Ports/Interfaces/McpServerHostPort";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import type { ProjectEditLock } from "@/Application/Projects/ProjectFiles/Models/ProjectEditLock";

import type { McpServerToolSetProvider } from "../McpServer/McpServerToolSetProvider";

export interface McpServerControllerDependencies
{
  readonly host: McpServerHostPort;
  readonly preferences: PreferencesService;
  readonly toolSets: McpServerToolSetProvider;
  readonly onAgentFocus: AgentFocusListener;
  readonly experiments?: ExperimentalAgentFeatures;
  readonly projectMcp?: Pick<RemoteMcpManager, "snapshot" | "bindings" | "subscribe">;
  readonly currentProjectId?: () => string | null;
  readonly editLock?: Pick<ProjectEditLock, "acquire">;
}
