import type { Credential, OAuthCredential } from "@earendil-works/pi-ai";

import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import { SUBSCRIPTION_OAUTH_CALLBACK_TIMEOUT_MS } from "../Config/SubscriptionOAuthConfig";
import type { SubscriptionOAuthStrategy } from "../Interfaces/SubscriptionOAuthStrategy";
import type { OAuthTokenResponse } from "../Types/OAuthTokenResponse";
import type { SubscriptionOAuthLoginInput } from "../Types/SubscriptionOAuthLoginInput";
import { SubscriptionOAuthCallbackParser } from "./SubscriptionOAuthCallbackParser";
import { SubscriptionOAuthPkceFactory } from "./SubscriptionOAuthPkceFactory";
import { SubscriptionOAuthTokenReader } from "./SubscriptionOAuthTokenReader";

export abstract class LoopbackOAuthStrategy implements SubscriptionOAuthStrategy
{
  async login(input: SubscriptionOAuthLoginInput): Promise<Credential>
  {
    input.signal.throwIfAborted();

    const pkce = await SubscriptionOAuthPkceFactory.createPkcePair();
    const state = SubscriptionOAuthPkceFactory.createState();
    const session = await input.loopback.beginOAuthCallback(this.callbackRequest());

    try {
      const authorizeUrl = this.authorizeUrl(session.redirectUrl, pkce.challenge, state);
      input.interaction.notify({ type: "auth-url", url: authorizeUrl });
      await this.openBrowser(input, authorizeUrl);

      const code = await this.waitForCode(input, session.sessionId, state);

      await input.loopback.cancelOAuthCallback(session.sessionId).catch(() => undefined);

      return await this.exchange(input, code, session.redirectUrl, pkce.verifier, state);
    } finally {
      await input.loopback.cancelOAuthCallback(session.sessionId).catch(() => undefined);
    }
  }

  protected abstract authorizeUrl(redirectUri: string, challenge: string, state: string): string;
  protected abstract tokenRequest(code: string, redirectUri: string, verifier: string, state: string): { readonly url: string; readonly init: RequestInit };
  protected abstract credentialExtras(tokens: OAuthTokenResponse): Record<string, unknown>;
  protected abstract callbackRequest(): OAuthCallbackRequest;

  protected async exchange(input: SubscriptionOAuthLoginInput, code: string, redirectUri: string, verifier: string, state: string): Promise<Credential>
  {
    const request = this.tokenRequest(code, redirectUri, verifier, state);
    const response = await input.fetchImpl(request.url, { ...request.init, signal: input.signal });

    if (!response.ok) {
      throw new Error(`subscription token exchange failed (HTTP ${response.status})`);
    }

    return this.toCredential(SubscriptionOAuthTokenReader.read(await response.json()));
  }

  protected callbackCode(url: string, state: string): string
  {
    return SubscriptionOAuthCallbackParser.parseCallbackUrl(url, state);
  }

  private async openBrowser(input: SubscriptionOAuthLoginInput, url: string): Promise<void>
  {
    try {
      await input.loopback.openExternalUrl(url);
    } catch {
    }
  }

  private async waitForCode(input: SubscriptionOAuthLoginInput, sessionId: string, state: string): Promise<string>
  {
    const callback = input.loopback
      .awaitOAuthCallback(sessionId, SUBSCRIPTION_OAUTH_CALLBACK_TIMEOUT_MS)
      .then((url) => this.callbackCode(url, state));

    const manual = input.interaction
      .prompt({
        type: "manual-code",
        message: "The browser did not return here automatically. Paste the full redirect URL or the authorization code.",
        placeholder: "code or https://…",
      })
      .then((text) => SubscriptionOAuthCallbackParser.parseManualCode(text, state));

    try {
      return await LoopbackOAuthStrategy.raceWithAbort(input.signal, [callback, manual]);
    } finally {
      void callback.catch(() => undefined);
      void manual.catch(() => undefined);
    }
  }

  private toCredential(tokens: OAuthTokenResponse): OAuthCredential
  {
    return {
      type: "oauth",
      access: tokens.accessToken,
      refresh: tokens.refreshToken,
      expires: tokens.expiresAt,
      ...this.credentialExtras(tokens),
    };
  }

  private static async raceWithAbort(signal: AbortSignal, contenders: readonly Promise<string>[]): Promise<string>
  {
    if (signal.aborted) {
      signal.throwIfAborted();
    }

    let onAbort: (() => void) | undefined;

    try {
      return await Promise.race([
        ...contenders,
        new Promise<never>((_, reject) => {
          onAbort = () => reject(new Error("subscription login was cancelled"));
          signal.addEventListener("abort", onAbort, { once: true });
        }),
      ]);
    } finally {
      if (onAbort !== undefined) {
        signal.removeEventListener("abort", onAbort);
      }
    }
  }
}
