import type { McpServerStatus } from "@/Application/Ports/Types/McpServerStatus";
import type { McpServerPreference } from "@/Application/Preferences/Interfaces/McpServerPreference";

export interface McpServerControllerSnapshot
{
  readonly settings: McpServerPreference;
  readonly status: McpServerStatus;
  readonly busy: boolean;
  readonly error: string | null;
  readonly modeActive: boolean;
}
