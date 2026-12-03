import { auth, Client, UnauthorizedError } from "@modelcontextprotocol/client";
import type { ClientOptions, FetchLike, OAuthClientProvider, Tool, Transport } from "@modelcontextprotocol/client";

import { MCP_CLIENT_NAME, MCP_CLIENT_VERSION } from "@/Application/Mcp/Config/McpConfig";
import type { McpClientFactory, McpConnectInput } from "@/Application/Mcp/Interfaces/McpClientFactory";
import type { McpClientHandlers, McpClientPort } from "@/Application/Mcp/Interfaces/McpClientPort";
import type { SdkMcpClientFactoryOptions } from "../Interfaces/SdkMcpClientFactoryOptions";
import type { SdkTransportKind } from "../Types/SdkTransportKind";
import { McpGuardedFetch } from "./McpGuardedFetch";
import { McpOAuthClientProvider } from "./McpOAuthClientProvider";
import { McpSdkTransportFactory } from "./McpSdkTransportFactory";
import { McpToolResultMapper } from "./McpToolResultMapper";
import { SdkMcpClient } from "./SdkMcpClient";

export class SdkMcpClientFactory implements McpClientFactory
{
  private readonly options: SdkMcpClientFactoryOptions;

  constructor(options: SdkMcpClientFactoryOptions = {})
  {
    this.options = options;
  }

  async connect(input: McpConnectInput, handlers: McpClientHandlers): Promise<McpClientPort>
  {
    const fetchImpl = McpGuardedFetch.create(this.options.fetch);

    if (input.config.authMode === "oauth") {
      return this.connectWithOAuth(input, handlers, fetchImpl);
    }

    return this.openWithFallback(input, handlers, fetchImpl, undefined);
  }

  private async connectWithOAuth(input: McpConnectInput, handlers: McpClientHandlers, fetchImpl: FetchLike): Promise<McpClientPort>
  {
    const oauth = this.options.oauth;

    if (oauth === undefined || input.config.secretRef === null) {
      throw new Error("oauth-requires-helper");
    }

    const session = await oauth.interaction.prepare();

    const provider = new McpOAuthClientProvider({
      scope: input.config.secretRef,
      session,
      secretStore: oauth.secretStore,
    });

    if (input.interactive === false) {
      return provider.withoutInteraction(() => this.authorizeAndOpen(input, handlers, fetchImpl, provider));
    }

    return this.authorizeAndOpen(input, handlers, fetchImpl, provider);
  }

  private async authorizeAndOpen(input: McpConnectInput, handlers: McpClientHandlers, fetchImpl: FetchLike, provider: McpOAuthClientProvider): Promise<McpClientPort>
  {
    const serverUrl = new URL(input.config.url);

    try {
      return await this.openWithFallback(input, handlers, fetchImpl, provider);
    } catch (error) {
      if (!SdkMcpClientFactory.isAuthRequired(error)) {
        throw error;
      }
    }

    const result = await auth(provider, { serverUrl, fetchFn: fetchImpl });

    if (result === "REDIRECT") {
      const code = provider.takeAuthorizationCode();

      if (code === null) {
        throw new Error("oauth authorization callback did not include a code");
      }

      await auth(provider, { serverUrl, authorizationCode: code, fetchFn: fetchImpl });
    }

    return this.openWithFallback(input, handlers, fetchImpl, provider);
  }

  private async openWithFallback(input: McpConnectInput, handlers: McpClientHandlers, fetchImpl: FetchLike, oauthProvider: OAuthClientProvider | undefined): Promise<McpClientPort>
  {
    if (input.config.transportPolicy !== "legacy-sse-fallback") {
      return this.open("streamable", input, handlers, fetchImpl, oauthProvider);
    }

    try {
      return await this.open("streamable", input, handlers, fetchImpl, oauthProvider);
    } catch {
      return this.open("sse", input, handlers, fetchImpl, oauthProvider);
    }
  }

  private async open(kind: SdkTransportKind, input: McpConnectInput, handlers: McpClientHandlers, fetchImpl: FetchLike, oauthProvider: OAuthClientProvider | undefined): Promise<McpClientPort>
  {
    const client = new Client({ name: MCP_CLIENT_NAME, version: MCP_CLIENT_VERSION }, this.clientOptions(handlers));

    let transport: Transport;

    if (kind === "sse") {
      transport = McpSdkTransportFactory.sse(input.config, input.authToken, fetchImpl, oauthProvider);
    } else {
      transport = McpSdkTransportFactory.streamable(input.config, input.authToken, fetchImpl, oauthProvider);
    }

    try {
      await client.connect(transport, { timeout: input.config.timeoutMs });
    } catch (error) {
      await SdkMcpClientFactory.discard(client, transport);
      throw error;
    }

    transport.onerror = (error) => handlers.onError(error);
    transport.onclose = () => handlers.onClosed();

    const version = client.getServerVersion();

    return new SdkMcpClient(client, {
      serverName: version?.name ?? null,
      serverVersion: version?.version ?? null,
      protocolVersion: client.getNegotiatedProtocolVersion() ?? null,
    }, { timeoutMs: input.config.timeoutMs, ...(oauthProvider instanceof McpOAuthClientProvider ? { oauth: oauthProvider } : {}) });
  }

  private static isAuthRequired(error: unknown): boolean
  {
    if (error instanceof UnauthorizedError) {
      return true;
    }

    const message = error instanceof Error ? error.message : String(error);

    return /401|unauthorized|www-authenticate/i.test(message);
  }

  private clientOptions(handlers: McpClientHandlers): ClientOptions
  {
    return {
      listChanged: {
        tools: {
          autoRefresh: true,
          debounceMs: 0,
          onChanged: (error: Error | null, tools: Tool[] | null) => {
            if (error !== null) {
              handlers.onError(error);

              return;
            }

            if (tools !== null) {
              handlers.onToolsChanged(tools.map((tool) => McpToolResultMapper.toDescriptor(tool)));
            }
          },
        },
      },
    };
  }

  private static async discard(client: Client, transport: Transport): Promise<void>
  {
    transport.onerror = undefined;
    transport.onclose = undefined;

    try {
      await client.close();
    } catch {
    }
  }
}
