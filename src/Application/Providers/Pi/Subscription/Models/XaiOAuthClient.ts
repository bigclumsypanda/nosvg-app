import type { OAuthCredential } from "@earendil-works/pi-ai";

import type { ProviderFetch } from "@/Application/Ports/Types/ProviderFetch";
import { SUBSCRIPTION_OAUTH_EXPIRY_SKEW_MS } from "../Config/SubscriptionOAuthConfig";
import { XAI_CLIENT_ID, XAI_DEFAULT_TOKEN_SECONDS, XAI_TOKEN_URL } from "../Config/XaiOAuthConfig";
import type { XaiOAuthResponse } from "../Interfaces/XaiOAuthResponse";

export class XaiOAuthClient
{
  static async post(fetchImpl: ProviderFetch, url: string, fields: Readonly<Record<string, string>>, signal: AbortSignal): Promise<XaiOAuthResponse>
  {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
      signal,
    });

    let body: unknown;

    try {
      body = await response.json();
    } catch {
      throw new Error(`xAI sign-in returned invalid JSON (HTTP ${response.status})`);
    }

    return { ok: response.ok, status: response.status, body: typeof body === "object" && body !== null && !Array.isArray(body) ? body as Record<string, unknown> : {} };
  }

  static async refresh(fetchImpl: ProviderFetch, credential: OAuthCredential, signal: AbortSignal): Promise<OAuthCredential>
  {
    const response = await XaiOAuthClient.post(fetchImpl, XAI_TOKEN_URL, { grant_type: "refresh_token", client_id: XAI_CLIENT_ID, refresh_token: credential.refresh }, signal);

    if (!response.ok) {
      throw XaiOAuthClient.failure("token refresh", response);
    }

    return XaiOAuthClient.credential(response.body, credential.refresh);
  }

  static credential(body: Readonly<Record<string, unknown>>, previousRefresh?: string): OAuthCredential
  {
    const access = body["access_token"];
    const refresh = body["refresh_token"] ?? previousRefresh;
    const expiresIn = body["expires_in"] ?? XAI_DEFAULT_TOKEN_SECONDS;

    if (typeof access !== "string" || access === "" || typeof refresh !== "string" || refresh === "" || typeof expiresIn !== "number" || !(expiresIn > 0)) {
      throw new Error("xAI token response is missing required fields");
    }

    return { type: "oauth", access, refresh, expires: Date.now() + expiresIn * 1000 - SUBSCRIPTION_OAUTH_EXPIRY_SKEW_MS };
  }

  static failure(action: string, response: XaiOAuthResponse): Error
  {
    const detail = [response.body["error"], response.body["error_description"]].filter((part) => typeof part === "string").join(": ");

    return new Error(`xAI ${action} failed (HTTP ${response.status})${detail === "" ? "" : `: ${detail}`}`);
  }
}
