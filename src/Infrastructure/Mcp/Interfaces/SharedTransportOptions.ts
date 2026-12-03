import type { AuthProvider, FetchLike, OAuthClientProvider } from "@modelcontextprotocol/client";

export interface SharedTransportOptions
{
  readonly requestInit: RequestInit;
  readonly fetch: FetchLike;
  readonly authProvider?: AuthProvider | OAuthClientProvider;
}
