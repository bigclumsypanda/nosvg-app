import type { Credential } from "@earendil-works/pi-ai";

import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import { OPENROUTER_AUTHORIZE_URL, OPENROUTER_CALLBACK_PATH_PREFIX, OPENROUTER_KEY_URL } from "../Config/OpenRouterOAuthConfig";
import type { SubscriptionOAuthLoginInput } from "../Types/SubscriptionOAuthLoginInput";
import { LoopbackOAuthStrategy } from "./LoopbackOAuthStrategy";

export class OpenRouterSignInStrategy extends LoopbackOAuthStrategy
{
  private readonly path = `${OPENROUTER_CALLBACK_PATH_PREFIX}${crypto.randomUUID()}`;

  protected callbackRequest(): OAuthCallbackRequest
  {
    return { path: this.path };
  }

  protected authorizeUrl(redirectUri: string, challenge: string, _state: string): string
  {
    const params = new URLSearchParams({ callback_url: redirectUri, code_challenge: challenge, code_challenge_method: "S256" });

    return `${OPENROUTER_AUTHORIZE_URL}?${params.toString()}`;
  }

  protected tokenRequest(code: string, _redirectUri: string, verifier: string, _state: string): { readonly url: string; readonly init: RequestInit }
  {
    return {
      url: OPENROUTER_KEY_URL,
      init: {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: "S256" }),
      },
    };
  }

  protected credentialExtras(): Record<string, unknown>
  {
    return {};
  }

  protected override callbackCode(url: string, _state: string): string
  {
    const parsed = new URL(url);
    const code = parsed.searchParams.get("code");

    if (code === null || code === "") {
      throw new Error(`OpenRouter sign-in was not completed (${parsed.searchParams.get("error") ?? "no code"})`);
    }

    return code;
  }

  protected override async exchange(input: SubscriptionOAuthLoginInput, code: string, redirectUri: string, verifier: string, state: string): Promise<Credential>
  {
    const request = this.tokenRequest(code, redirectUri, verifier, state);
    const response = await input.fetchImpl(request.url, { ...request.init, signal: input.signal });

    if (!response.ok) {
      throw new Error(`OpenRouter key exchange failed (HTTP ${response.status})`);
    }

    const body: unknown = await response.json();
    const key = typeof body === "object" && body !== null ? (body as Record<string, unknown>)["key"] : undefined;

    if (typeof key !== "string" || key === "") {
      throw new Error("OpenRouter returned no API key");
    }

    return { type: "api_key", key };
  }
}
