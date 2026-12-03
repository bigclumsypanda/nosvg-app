import type { ProjectMcpServerInput } from "@/Application/Persistence/Interfaces/ProjectMcpServerInput";

import type { McpServerIssue } from "./McpServerIssue";

export interface McpServerValidation
{
  readonly valid: boolean;
  readonly input: ProjectMcpServerInput | null;
  readonly issues: readonly McpServerIssue[];
}
