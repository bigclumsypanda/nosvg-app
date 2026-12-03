import type { ProviderHttpClientOptions } from "@/Application/Ports/Interfaces/ProviderHttpClientOptions";
import type { ProviderFetch } from "@/Application/Ports/Types/ProviderFetch";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";
import { PolicyBoundFetchFactory } from "@/Infrastructure/Ai/Models/PolicyBoundFetchFactory";
import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const providerHttpMockMethods = {
  createFetch(this: MockNativeBridge, policy: ProviderDestinationPolicy, options?: ProviderHttpClientOptions): ProviderFetch
  {
    const nativeFetch = this.provider.fetch
      ?? (() =>
        Promise.resolve(
          new Response(this.provider.response.body, {
            headers: this.provider.response.headers,
            status: this.provider.response.status,
          }),
        ));

    return PolicyBoundFetchFactory.create(nativeFetch, policy, options);
  },
};
