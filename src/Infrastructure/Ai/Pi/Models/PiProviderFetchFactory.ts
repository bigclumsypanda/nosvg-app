import type { ProviderHttpPort } from "@/Application/Ports/Interfaces/ProviderHttpPort";
import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import type { ProviderFetch } from "@/Application/Ports/Types/ProviderFetch";
import type { ProviderRequestOperation } from "@/Application/Ports/Types/ProviderRequestOperation";
import { ProviderDestinationPolicyFactory } from "@/Application/Providers/Adapters/ProviderDestinationPolicyFactory";

export class PiProviderFetchFactory
{
  static create(profile: ProviderProfile, providerHttp: ProviderHttpPort | undefined, operation: ProviderRequestOperation): ProviderFetch | undefined
  {
    if (providerHttp === undefined) {
      return undefined;
    }

    try {
      const policy = ProviderDestinationPolicyFactory.create(profile);

      return providerHttp.createFetch(policy, { providerId: profile.id, operation });
    } catch {
      return undefined;
    }
  }
}
