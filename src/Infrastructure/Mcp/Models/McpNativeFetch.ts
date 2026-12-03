import type { FetchLike } from "@modelcontextprotocol/client";

import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";
import { ProviderDestinationValidator } from "@/Application/Security/Paths/ProviderDestinationValidator";

export class McpNativeFetch
{
  static create(http: ProviderHttpPort): FetchLike
  {
    return (url, init) => {
      const target = new URL(typeof url === "string" ? url : url.toString());

      return http.createFetch(McpNativeFetch.policy(target))(target.href, init);
    };
  }

  private static policy(target: URL): ProviderDestinationPolicy
  {
    if (ProviderDestinationValidator.isLoopbackProviderHost(target.hostname)) {
      return { allowedOrigins: [], allowLocalInference: true };
    }

    return { allowedOrigins: [ProviderDestinationValidator.normalizeProviderOrigin(target.href)], allowLocalInference: false };
  }
}
