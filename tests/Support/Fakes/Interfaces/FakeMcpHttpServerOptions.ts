import type { McpToolDescriptor } from "@/Application/Mcp/Interfaces/McpToolDescriptor";

export interface FakeMcpHttpServerOptions
{
  readonly mode?: "streamable" | "sse";
  readonly tools?: readonly McpToolDescriptor[];
  readonly delayMs?: number;
  readonly failTool?: boolean;
}
