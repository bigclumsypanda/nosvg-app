import type { McpServerStatus } from "@/Application/Ports/Types/McpServerStatus";
import type { McpServerPreference } from "@/Application/Preferences/Interfaces/McpServerPreference";

import type { McpServerControllerDependencies } from "./McpServerControllerDependencies";

export interface McpServerProjectGatewayInput
{
  readonly dependencies: Pick<McpServerControllerDependencies, "projectMcp" | "currentProjectId">;
  readonly settings: () => McpServerPreference;
  readonly status: () => McpServerStatus;
}
