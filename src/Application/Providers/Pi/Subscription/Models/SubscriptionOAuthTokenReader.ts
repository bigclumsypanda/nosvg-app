import { SUBSCRIPTION_OAUTH_EXPIRY_SKEW_MS } from "../Config/SubscriptionOAuthConfig";
import type { OAuthTokenResponse } from "../Types/OAuthTokenResponse";

export class SubscriptionOAuthTokenReader
{
  static read(value: unknown): OAuthTokenResponse
  {
    if (typeof value !== "object" || value === null) {
      throw new Error("subscription token response is not an object");
    }

    const record = value as Record<string, unknown>;
    const accessToken = record["access_token"];
    const refreshToken = record["refresh_token"];
    const expiresIn = record["expires_in"];
    const hasTokens = typeof accessToken === "string" && accessToken !== "" && typeof refreshToken === "string" && refreshToken !== "";
    const hasExpiry = typeof expiresIn === "number" && Number.isFinite(expiresIn) && expiresIn > 0;

    if (!hasTokens || !hasExpiry) {
      throw new Error("subscription token response is missing required fields");
    }

    return {
      accessToken,
      refreshToken,
      expiresAt: Date.now() + expiresIn * 1000 - SUBSCRIPTION_OAUTH_EXPIRY_SKEW_MS,
    };
  }
}
