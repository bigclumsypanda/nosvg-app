import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import { CHATGPT_AUTHORIZE_URL, CHATGPT_CLIENT_ID, CHATGPT_ORIGINATOR, CHATGPT_REDIRECT_PATH, CHATGPT_REDIRECT_PORT, CHATGPT_SCOPE, CHATGPT_TOKEN_URL } from "../Config/ChatGptOAuthConfig";
import type { OAuthTokenResponse } from "../Types/OAuthTokenResponse";
import { ChatGptAccountId } from "./ChatGptAccountId";
import { LoopbackOAuthStrategy } from "./LoopbackOAuthStrategy";

export class ChatGptSubscriptionStrategy extends LoopbackOAuthStrategy
{
  protected callbackRequest(): OAuthCallbackRequest
  {
    return { port: CHATGPT_REDIRECT_PORT, path: CHATGPT_REDIRECT_PATH };
  }

  protected authorizeUrl(redirectUri: string, challenge: string, state: string): string
  {
    const params = new URLSearchParams({
      response_type: "code",
      client_id: CHATGPT_CLIENT_ID,
      redirect_uri: redirectUri,
      scope: CHATGPT_SCOPE,
      code_challenge: challenge,
      code_challenge_method: "S256",
      state,
      id_token_add_organizations: "true",
      codex_cli_simplified_flow: "true",
      originator: CHATGPT_ORIGINATOR,
    });

    return `${CHATGPT_AUTHORIZE_URL}?${params.toString()}`;
  }

  protected tokenRequest(code: string, redirectUri: string, verifier: string, _state: string): { readonly url: string; readonly init: RequestInit }
  {
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: CHATGPT_CLIENT_ID,
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri,
    });

    return {
      url: CHATGPT_TOKEN_URL,
      init: {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      },
    };
  }

  protected credentialExtras(tokens: OAuthTokenResponse): Record<string, unknown>
  {
    return { accountId: ChatGptAccountId.extract(tokens.accessToken) };
  }
}
