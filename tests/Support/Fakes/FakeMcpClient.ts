import type { McpCallResult } from "@/Application/Mcp/Interfaces/McpCallResult";
import type { McpClientPort, McpToolCallInput } from "@/Application/Mcp/Interfaces/McpClientPort";
import type { McpToolDescriptor } from "@/Application/Mcp/Interfaces/McpToolDescriptor";

export class FakeMcpClient implements McpClientPort
{
  readonly handshake = { serverName: "fake", serverVersion: "1.0.0", protocolVersion: "2025-06-18" };
  readonly calls: McpToolCallInput[] = [];
  closed = false;
  failure: Error | null = null;
  result: McpCallResult = { isError: false, content: [{ type: "text", text: "ok" }], structuredContent: null };
  private readonly tools: readonly McpToolDescriptor[];

  constructor(tools: readonly McpToolDescriptor[])
  {
    this.tools = tools;
  }

  listTools(): Promise<readonly McpToolDescriptor[]>
  {
    return this.failure === null ? Promise.resolve(this.tools) : Promise.reject(this.failure);
  }

  callTool(input: McpToolCallInput): Promise<McpCallResult>
  {
    this.calls.push(input);

    return this.failure === null ? Promise.resolve(this.result) : Promise.reject(this.failure);
  }

  close(): Promise<void>
  {
    this.closed = true;

    return Promise.resolve();
  }
}
