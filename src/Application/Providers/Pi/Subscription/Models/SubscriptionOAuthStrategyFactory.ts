import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";
import type { SubscriptionOAuthStrategy } from "../Interfaces/SubscriptionOAuthStrategy";
import { ChatGptSubscriptionStrategy } from "./ChatGptSubscriptionStrategy";
import { ClaudeSubscriptionStrategy } from "./ClaudeSubscriptionStrategy";
import { OpenRouterSignInStrategy } from "./OpenRouterSignInStrategy";
import { XaiSubscriptionStrategy } from "./XaiSubscriptionStrategy";

export class SubscriptionOAuthStrategyFactory
{
  static forProvider(kind: ProviderKind, baseProviderId: string | undefined): SubscriptionOAuthStrategy | undefined
  {
    if (kind === "codex") {
      return new ChatGptSubscriptionStrategy();
    }

    if (kind === "anthropic") {
      return new ClaudeSubscriptionStrategy();
    }

    if (baseProviderId === "xai") {
      return new XaiSubscriptionStrategy();
    }

    if (baseProviderId === "openrouter") {
      return new OpenRouterSignInStrategy();
    }

    return undefined;
  }
}
