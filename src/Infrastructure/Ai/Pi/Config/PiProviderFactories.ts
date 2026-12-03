import type { Provider } from "@earendil-works/pi-ai";

import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";
import { PI_BUILTIN_PROVIDER_HOSTS, type PiBuiltinProviderHost } from "./PiBuiltinProviderHosts";

export class PiProviderFactories
{
  static async forKind(kind: ProviderKind): Promise<Provider | null>
  {
    switch (kind) {
      case "openai":
        return (await import("@earendil-works/pi-ai/providers/openai")).openaiProvider();

      case "anthropic":
        return (await import("@earendil-works/pi-ai/providers/anthropic")).anthropicProvider();

      case "google":
        return (await import("@earendil-works/pi-ai/providers/google")).googleProvider();

      case "codex":
        return (await import("@earendil-works/pi-ai/providers/openai-codex")).openaiCodexProvider();

      case "openai-compatible":
      case "local":
        return null;
    }
  }

  static async forBaseUrl(baseUrl: string): Promise<Provider | null>
  {
    const match = PiProviderFactories.matchBaseUrl(baseUrl);

    return match === undefined ? null : match.load();
  }

  static async builtinId(profile: { readonly kind: ProviderKind; readonly baseUrl: string }): Promise<string | undefined>
  {
    const provider = (await PiProviderFactories.forKind(profile.kind)) ?? (await PiProviderFactories.forBaseUrl(profile.baseUrl));

    return provider?.id;
  }

  static matchesBaseUrl(baseUrl: string): boolean
  {
    return PiProviderFactories.matchBaseUrl(baseUrl) !== undefined;
  }

  static sessionHeader(baseUrl: string): string | undefined
  {
    return PiProviderFactories.matchBaseUrl(baseUrl)?.sessionHeader;
  }

  static modelsDevId(baseUrl: string): string | undefined
  {
    return PiProviderFactories.matchBaseUrl(baseUrl)?.modelsDevId;
  }

  private static matchBaseUrl(baseUrl: string): PiBuiltinProviderHost | undefined
  {
    let url: URL;

    try {
      url = new URL(baseUrl);
    } catch {
      return undefined;
    }

    return PI_BUILTIN_PROVIDER_HOSTS.find((candidate) => candidate.host === url.hostname && url.pathname.startsWith(candidate.path));
  }
}
