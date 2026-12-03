export interface AgentSetupStatus
{
  readonly readyProviders: number;
  readonly models: number;
  readonly defaultModel: string | null;
  readonly skills: number;
  readonly servers: number;
  readonly serversOnByDefault: number;
  readonly mcpModeRunning: boolean;
  readonly mcpModePort: number | null;
}
