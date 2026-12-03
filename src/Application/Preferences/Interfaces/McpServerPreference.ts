import type { McpServerExposure } from "@/Application/Ports/Types/McpServerExposure";

export interface McpServerPreference
{
  readonly exposure: McpServerExposure;
  readonly port: number;
  readonly autoStart: boolean;
  readonly disabledTools?: readonly string[];
  // A local decision, never a project's: absent (older settings) means off.
  readonly shareProjectServers?: boolean;
}
