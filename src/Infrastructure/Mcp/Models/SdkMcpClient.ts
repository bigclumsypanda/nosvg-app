import type { Client, Tool } from "@modelcontextprotocol/client";

import type { McpCallResult } from "@/Application/Mcp/Interfaces/McpCallResult";
import type { McpClientHandshake, McpClientPort, McpToolCallInput } from "@/Application/Mcp/Interfaces/McpClientPort";
import type { McpToolDescriptor } from "@/Application/Mcp/Interfaces/McpToolDescriptor";
import type { McpOAuthClientProvider } from "./McpOAuthClientProvider";
import { McpToolResultMapper } from "./McpToolResultMapper";

export class SdkMcpClient implements McpClientPort
{
  readonly handshake: McpClientHandshake;
  private readonly client: Client;
  private readonly timeoutMs: number;
  private readonly oauth: McpOAuthClientProvider | null;

  constructor(client: Client, handshake: McpClientHandshake, options: { readonly timeoutMs: number; readonly oauth?: McpOAuthClientProvider })
  {
    this.client = client;
    this.handshake = handshake;
    this.timeoutMs = options.timeoutMs;
    this.oauth = options.oauth ?? null;
  }

  async listTools(): Promise<readonly McpToolDescriptor[]>
  {
    const result = await this.client.listTools({}, { timeout: this.timeoutMs });

    return result.tools.map((tool: Tool) => McpToolResultMapper.toDescriptor(tool));
  }

  async callTool(input: McpToolCallInput): Promise<McpCallResult>
  {
    const call = async (): Promise<McpCallResult> =>
      McpToolResultMapper.toCallResult(await this.client.callTool({ name: input.name, arguments: { ...input.args } }, { signal: input.signal, timeout: this.timeoutMs }));

    return input.interactive === false && this.oauth !== null ? this.oauth.withoutInteraction(call) : call();
  }

  async close(): Promise<void>
  {
    await this.client.close();
  }
}
