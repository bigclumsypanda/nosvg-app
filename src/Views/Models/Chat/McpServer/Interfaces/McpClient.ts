import type { McpClientId } from "../Types/McpClientId";

export interface McpClient
{
  readonly id: McpClientId;
  readonly name: string;
  readonly kind: "app" | "terminal";
}
