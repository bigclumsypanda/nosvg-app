import type { McpClientFactory, McpConnectInput } from "@/Application/Mcp/Interfaces/McpClientFactory";
import type { McpClientHandlers, McpClientPort } from "@/Application/Mcp/Interfaces/McpClientPort";
import type { McpServerConfig } from "@/Application/Mcp/Interfaces/McpServerConfig";
import type { McpToolDescriptor } from "@/Application/Mcp/Interfaces/McpToolDescriptor";

import { FakeMcpClient } from "./FakeMcpClient";

export class FakeMcpClientFactory implements McpClientFactory
{
  readonly clients: FakeMcpClient[] = [];
  readonly handlers: McpClientHandlers[] = [];
  readonly inputs: McpConnectInput[] = [];
  connections = 0;
  failure: Error | null = null;
  hold: Promise<void> | null = null;
  toolSets: readonly (readonly McpToolDescriptor[])[] | null = null;
  private readonly tools: readonly McpToolDescriptor[];

  constructor(tools: readonly McpToolDescriptor[])
  {
    this.tools = tools;
  }

  static serverConfig(overrides: Partial<McpServerConfig> = {}): McpServerConfig
  {
    return {
      id: "server-1",
      stableKey: "server",
      displayName: "Server",
      url: "https://mcp.example.com",
      transportPolicy: "streamable-http",
      authMode: "none",
      secretRef: null,
      timeoutMs: 5_000,
      allowedTools: null,
      deniedTools: [],
      ...overrides,
    };
  }

  async connect(input: McpConnectInput, handlers: McpClientHandlers): Promise<McpClientPort>
  {
    await this.hold;

    return this.connectNow(input, handlers);
  }

  private connectNow(input: McpConnectInput, handlers: McpClientHandlers): Promise<McpClientPort>
  {
    const tools = this.toolSets?.[this.connections] ?? this.tools;

    this.connections += 1;
    this.inputs.push(input);

    if (this.failure !== null) {
      return Promise.reject(this.failure);
    }

    this.handlers.push(handlers);

    const client = new FakeMcpClient(tools);

    this.clients.push(client);

    return Promise.resolve(client);
  }
}
