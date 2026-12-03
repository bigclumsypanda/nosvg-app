import type { ProjectFileToolDependencies } from "@/Application/Agents/Interfaces/ProjectFileToolDependencies";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";

import type { McpToolBinding } from "@/Application/Mcp/Interfaces/McpToolBinding";
import type { ProjectEditLock } from "@/Application/Projects/ProjectFiles/Models/ProjectEditLock";
import type { McpServerCallContext } from "./McpServerCallContext";
import type { McpServerToolSet } from "./McpServerToolSet";

export interface McpServerToolServiceDependencies
{
  readonly resolveToolSet: () => Promise<McpServerToolSet>;
  readonly onEvent: (event: NoSvgAgentEvent, call: McpServerCallContext) => void;
  readonly createCallId?: () => string;
  readonly isToolEnabled?: (name: string) => boolean;
  readonly projectTools?: () => readonly McpToolBinding[];
  readonly projectFiles?: () => ProjectFileToolDependencies | null;
  readonly editLock?: Pick<ProjectEditLock, "acquire">;
}
