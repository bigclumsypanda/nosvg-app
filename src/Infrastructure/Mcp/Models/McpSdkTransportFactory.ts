import { SSEClientTransport, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import type { FetchLike, OAuthClientProvider, SSEClientTransportOptions, StreamableHTTPClientTransportOptions } from "@modelcontextprotocol/client";

import type { McpServerConfig } from "@/Application/Mcp/Interfaces/McpServerConfig";

import type { SharedTransportOptions } from "../Interfaces/SharedTransportOptions";

export class McpSdkTransportFactory
{
  static streamable(config: McpServerConfig, authToken: string | null, fetchImpl: FetchLike, oauthProvider?: OAuthClientProvider): StreamableHTTPClientTransport
  {
    const options: StreamableHTTPClientTransportOptions = McpSdkTransportFactory.shared(authToken, fetchImpl, oauthProvider);

    return new StreamableHTTPClientTransport(new URL(config.url), options);
  }

  static sse(config: McpServerConfig, authToken: string | null, fetchImpl: FetchLike, oauthProvider?: OAuthClientProvider): SSEClientTransport
  {
    const options: SSEClientTransportOptions = McpSdkTransportFactory.shared(authToken, fetchImpl, oauthProvider);

    return new SSEClientTransport(new URL(config.url), options);
  }

  private static shared(authToken: string | null, fetchImpl: FetchLike, oauthProvider?: OAuthClientProvider): SharedTransportOptions
  {
    return {
      requestInit: { credentials: "omit" },
      fetch: fetchImpl,
      ...McpSdkTransportFactory.authProvider(authToken, oauthProvider),
    };
  }

  private static authProvider(authToken: string | null, oauthProvider?: OAuthClientProvider): Pick<SharedTransportOptions, "authProvider">
  {
    if (oauthProvider !== undefined) {
      return { authProvider: oauthProvider };
    }

    if (authToken === null) {
      return {};
    }

    return { authProvider: { token: () => Promise.resolve(authToken) } };
  }
}
