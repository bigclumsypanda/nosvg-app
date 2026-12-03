import { describe, expect, it } from "vitest";

import { ChatGptSubscriptionStrategy } from "@/Application/Providers/Pi/Subscription/Models/ChatGptSubscriptionStrategy";
import { ClaudeSubscriptionStrategy } from "@/Application/Providers/Pi/Subscription/Models/ClaudeSubscriptionStrategy";
import { OpenRouterSignInStrategy } from "@/Application/Providers/Pi/Subscription/Models/OpenRouterSignInStrategy";
import { SubscriptionOAuthStrategyFactory } from "@/Application/Providers/Pi/Subscription/Models/SubscriptionOAuthStrategyFactory";
import { XaiSubscriptionStrategy } from "@/Application/Providers/Pi/Subscription/Models/XaiSubscriptionStrategy";

describe("SubscriptionOAuthStrategyFactory", () => {
  it("selects the subscription flow by kind, or by the built-in provider a compatible address belongs to", () => {
    expect(SubscriptionOAuthStrategyFactory.forProvider("codex", undefined)).toBeInstanceOf(ChatGptSubscriptionStrategy);
    expect(SubscriptionOAuthStrategyFactory.forProvider("anthropic", undefined)).toBeInstanceOf(ClaudeSubscriptionStrategy);
    expect(SubscriptionOAuthStrategyFactory.forProvider("openai-compatible", "xai")).toBeInstanceOf(XaiSubscriptionStrategy);
    expect(SubscriptionOAuthStrategyFactory.forProvider("openai-compatible", "openrouter")).toBeInstanceOf(OpenRouterSignInStrategy);
  });

  it("offers no browser sign-in for key-only providers", () => {
    expect(SubscriptionOAuthStrategyFactory.forProvider("openai", undefined)).toBeUndefined();
    expect(SubscriptionOAuthStrategyFactory.forProvider("google", undefined)).toBeUndefined();
    expect(SubscriptionOAuthStrategyFactory.forProvider("openai-compatible", "deepseek")).toBeUndefined();
    expect(SubscriptionOAuthStrategyFactory.forProvider("local", undefined)).toBeUndefined();
  });
});
