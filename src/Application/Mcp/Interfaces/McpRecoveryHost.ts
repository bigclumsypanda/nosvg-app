import type { McpServerRuntime } from "../Models/McpServerRuntime";

export interface McpRecoveryHost
{
  runtimes(): readonly McpServerRuntime[];
  renew(runtime: McpServerRuntime, interactive: boolean): Promise<unknown>;
  changed(): void;
}
