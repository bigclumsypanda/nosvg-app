import { useState } from "react";

export function useMonotonicTokenUsage<TUsage extends { readonly totalTokens?: number | undefined }>(usage: TUsage, scopeKey: string): TUsage
{
  const [peak, setPeak] = useState({ scopeKey, usage });
  const isNewScope = peak.scopeKey !== scopeKey;
  const hasGrown = (usage.totalTokens ?? 0) > (peak.usage.totalTokens ?? 0);

  if (isNewScope || hasGrown) {
    setPeak({ scopeKey, usage });

    return usage;
  }

  return peak.usage;
}
