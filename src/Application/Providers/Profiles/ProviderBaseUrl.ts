import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

import { PROVIDER_ENDPOINT_SUFFIXES } from "../Config/ProviderEndpointSuffixes";

export class ProviderBaseUrl
{
  static normalized(kind: ProviderKind, baseUrl: string): string
  {
    let url = ProviderBaseUrl.trimmed(baseUrl);

    for (const suffix of PROVIDER_ENDPOINT_SUFFIXES[kind] ?? []) {
      if (url.toLowerCase().endsWith(suffix)) {
        url = ProviderBaseUrl.trimmed(url.slice(0, -suffix.length));
        break;
      }
    }

    return url;
  }

  private static trimmed(url: string): string
  {
    return url.trim().replace(/\/+$/u, "");
  }
}
