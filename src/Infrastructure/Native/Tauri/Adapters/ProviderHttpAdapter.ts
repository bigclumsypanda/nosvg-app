import { fetch as tauriFetch } from "@tauri-apps/plugin-http";

import type { ProviderHttpClientOptions } from "@/Application/Ports/Interfaces/ProviderHttpClientOptions";
import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { ProviderFetch } from "@/Application/Ports/Types/ProviderFetch";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";
import { PolicyBoundFetchFactory } from "@/Infrastructure/Ai/Models/PolicyBoundFetchFactory";

export class ProviderHttpAdapter
{
  static create(): ProviderHttpPort
  {
    return {
      createFetch(policy: ProviderDestinationPolicy, options?: ProviderHttpClientOptions): ProviderFetch
      {
        return PolicyBoundFetchFactory.create(tauriFetch, policy, options);
      },
    };
  }
}
