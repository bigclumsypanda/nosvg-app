import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useMonotonicTokenUsage } from "@/Views/Hooks/Chat/useMonotonicTokenUsage";

type Props = { readonly totalTokens: number; readonly scopeKey: string };

function renderUsage(initial: Props)
{
  return renderHook(({ totalTokens, scopeKey }: Props) => useMonotonicTokenUsage({ totalTokens }, scopeKey), { initialProps: initial });
}

describe("useMonotonicTokenUsage", () => {
  it("keeps the highest reading when the provider reports less", () => {
    const hook = renderUsage({ totalTokens: 5_100, scopeKey: "chat-1" });

    hook.rerender({ totalTokens: 4_200, scopeKey: "chat-1" });
    expect(hook.result.current.totalTokens).toBe(5_100);

    hook.rerender({ totalTokens: 6_000, scopeKey: "chat-1" });
    expect(hook.result.current.totalTokens).toBe(6_000);

    hook.rerender({ totalTokens: 5_900, scopeKey: "chat-1" });
    expect(hook.result.current.totalTokens).toBe(6_000);
  });

  it("starts over when the chat changes", () => {
    const hook = renderUsage({ totalTokens: 9_000, scopeKey: "chat-1" });

    hook.rerender({ totalTokens: 1_000, scopeKey: "chat-2" });

    expect(hook.result.current.totalTokens).toBe(1_000);
  });
});
