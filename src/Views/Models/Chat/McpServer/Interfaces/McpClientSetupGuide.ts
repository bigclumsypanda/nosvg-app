export interface McpClientSetupGuide
{
  readonly value: string;
  readonly format: "command" | "json";
  readonly installLink?: string;
}
