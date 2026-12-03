import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

// Claude subscription sign-in is hidden: Anthropic's terms disallow third-party apps and the provider refuses the tokens.
export const HIDDEN_SUBSCRIPTION_LOGIN_KINDS: ReadonlySet<ProviderKind> = new Set<ProviderKind>(["anthropic"]);
