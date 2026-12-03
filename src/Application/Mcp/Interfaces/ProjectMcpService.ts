import type { McpConnectionTestResult } from "./McpConnectionTestResult";
import type { McpServerConfig } from "./McpServerConfig";
import type { McpServerDraft } from "./McpServerDraft";
import type { McpServerSaveResult } from "./McpServerSaveResult";
import type { McpServerView } from "./McpServerView";

export interface ProjectMcpService
{
  list(projectId: string): Promise<readonly McpServerView[]>;
  save(projectId: string, draft: McpServerDraft): Promise<McpServerSaveResult>;
  remove(projectId: string, stableKey: string): Promise<void>;
  setEnabled(projectId: string, stableKey: string, enabled: boolean): Promise<void>;
  setToolsEnabled(projectId: string, stableKey: string, toolNames: readonly string[], enabled: boolean): Promise<void>;
  testConnection(projectId: string, stableKey: string): Promise<McpConnectionTestResult>;
  saveSecret(reference: string, value: string): Promise<void>;
  removeSecret(reference: string): Promise<void>;
  runtimeServers(projectId: string): Promise<readonly McpServerConfig[]>;
}
