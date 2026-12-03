import type { ModelAuth, OAuthAuth, OAuthCredential } from "@earendil-works/pi-ai";

import type { ProviderFetch } from "@/Application/Ports/Types/ProviderFetch";
import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";
import { CHATGPT_CLIENT_ID, CHATGPT_TOKEN_URL } from "../Config/ChatGptOAuthConfig";
import { CLAUDE_CLIENT_ID, CLAUDE_TOKEN_URL } from "../Config/ClaudeOAuthConfig";
import { ChatGptAccountId } from "./ChatGptAccountId";
import { SubscriptionOAuthTokenReader } from "./SubscriptionOAuthTokenReader";
import { XaiOAuthClient } from "./XaiOAuthClient";

// Pi's lazyOAuth dynamic import does not exist in the webview bundle and fails; mirror refresh/toAuth eagerly.
export class EagerSubscriptionOAuthFactory
{
  static forProvider(kind: ProviderKind, baseProviderId: string, fetchImpl: ProviderFetch): OAuthAuth | undefined
  {
    if (kind === "codex" || baseProviderId === "openai-codex") {
      return EagerSubscriptionOAuthFactory.codex(fetchImpl);
    }

    if (kind === "anthropic" || baseProviderId === "anthropic") {
      return EagerSubscriptionOAuthFactory.anthropic(fetchImpl);
    }

    if (baseProviderId === "xai") {
      return EagerSubscriptionOAuthFactory.xai(fetchImpl);
    }

    if (baseProviderId === "openrouter") {
      return EagerSubscriptionOAuthFactory.openRouter();
    }

    return undefined;
  }

  static xai(fetchImpl: ProviderFetch): OAuthAuth
  {
    return {
      name: "xAI (Grok/X subscription)",
      isSubscription: true,
      loginLabel: "Sign in with SuperGrok or X Premium",
      login: () => Promise.reject(new Error("subscription login runs through the NoSVG auth helper")),
      refresh: (credential, signal) => XaiOAuthClient.refresh(fetchImpl, credential, signal),
      toAuth: (credential) => EagerSubscriptionOAuthFactory.toApiKey(credential),
    };
  }

  static openRouter(): OAuthAuth
  {
    return {
      name: "OpenRouter OAuth",
      loginLabel: "Sign in with OpenRouter",
      login: () => Promise.reject(new Error("browser sign-in runs through the NoSVG auth helper")),
      refresh: (credential) => Promise.resolve(credential),
      toAuth: (credential) => EagerSubscriptionOAuthFactory.toApiKey(credential),
    };
  }

  static codex(fetchImpl: ProviderFetch): OAuthAuth
  {
    return {
      name: "OpenAI (ChatGPT Plus/Pro)",
      isSubscription: true,
      login: () => Promise.reject(new Error("subscription login runs through the NoSVG auth helper")),
      refresh: (credential, signal) => EagerSubscriptionOAuthFactory.refreshCodex(fetchImpl, credential, signal),
      toAuth: (credential) => EagerSubscriptionOAuthFactory.toApiKey(credential),
    };
  }

  static anthropic(fetchImpl: ProviderFetch): OAuthAuth
  {
    return {
      name: "Anthropic (Claude Pro/Max)",
      isSubscription: true,
      login: () => Promise.reject(new Error("subscription login runs through the NoSVG auth helper")),
      refresh: (credential, signal) => EagerSubscriptionOAuthFactory.refreshAnthropic(fetchImpl, credential, signal),
      toAuth: (credential) => EagerSubscriptionOAuthFactory.toApiKey(credential),
    };
  }

  private static toApiKey(credential: OAuthCredential): Promise<ModelAuth>
  {
    return Promise.resolve({ apiKey: credential.access });
  }

  private static async refreshCodex(fetchImpl: ProviderFetch, credential: OAuthCredential, signal: AbortSignal): Promise<OAuthCredential>
  {
    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: credential.refresh,
      client_id: CHATGPT_CLIENT_ID,
    });

    const response = await fetchImpl(CHATGPT_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal,
    });

    if (!response.ok) {
      throw new Error(`subscription token refresh failed (HTTP ${response.status})`);
    }

    const tokens = SubscriptionOAuthTokenReader.read(await response.json());

    return {
      type: "oauth",
      access: tokens.accessToken,
      refresh: tokens.refreshToken,
      expires: tokens.expiresAt,
      accountId: ChatGptAccountId.extract(tokens.accessToken),
    };
  }

  private static async refreshAnthropic(fetchImpl: ProviderFetch, credential: OAuthCredential, signal: AbortSignal): Promise<OAuthCredential>
  {
    const response = await fetchImpl(CLAUDE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        grant_type: "refresh_token",
        client_id: CLAUDE_CLIENT_ID,
        refresh_token: credential.refresh,
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(`subscription token refresh failed (HTTP ${response.status})`);
    }

    const tokens = SubscriptionOAuthTokenReader.read(await response.json());

    return {
      type: "oauth",
      access: tokens.accessToken,
      refresh: tokens.refreshToken,
      expires: tokens.expiresAt,
    };
  }
}
