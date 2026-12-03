import type { McpServerExposure } from "../Types/McpServerExposure";

export interface McpServerStartRequest
{
  readonly exposure: McpServerExposure;
  readonly port: number;
  readonly instructions: string;
}
