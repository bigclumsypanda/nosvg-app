import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import { CLAUDE_AUTHORIZE_URL, CLAUDE_CLIENT_ID, CLAUDE_REDIRECT_PATH, CLAUDE_REDIRECT_PORT, CLAUDE_SCOPES, CLAUDE_TOKEN_URL } from "../Config/ClaudeOAuthConfig";
import type { OAuthTokenResponse } from "../Types/OAuthTokenResponse";
import { LoopbackOAuthStrategy } from "./LoopbackOAuthStrategy";

export class ClaudeSubscriptionStrategy extends LoopbackOAuthStrategy
{
  protected callbackRequest(): OAuthCallbackRequest
  {
    return { port: CLAUDE_REDIRECT_PORT, path: CLAUDE_REDIRECT_PATH };
  }

  protected authorizeUrl(redirectUri: string, challenge: string, state: string): string
  {
    const params = new URLSearchParams({
      code: "true",
      response_type: "code",
      client_id: CLAUDE_CLIENT_ID,
      redirect_uri: redirectUri,
      scope: CLAUDE_SCOPES,
      code_challenge: challenge,
      code_challenge_method: "S256",
      state,
    });

    return `${CLAUDE_AUTHORIZE_URL}?${params.toString()}`;
  }

  protected tokenRequest(code: string, redirectUri: string, verifier: string, state: string): { readonly url: string; readonly init: RequestInit }
  {
    return {
      url: CLAUDE_TOKEN_URL,
      init: {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grant_type: "authorization_code",
          client_id: CLAUDE_CLIENT_ID,
          code,
          state,
          code_verifier: verifier,
          redirect_uri: redirectUri,
        }),
      },
    };
  }

  protected credentialExtras(_tokens: OAuthTokenResponse): Record<string, unknown>
  {
    return {};
  }
}
