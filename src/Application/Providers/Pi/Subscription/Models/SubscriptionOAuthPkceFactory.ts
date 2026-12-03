import { SUBSCRIPTION_OAUTH_PKCE_BYTES, SUBSCRIPTION_OAUTH_STATE_BYTES } from "../Config/SubscriptionOAuthConfig";

export class SubscriptionOAuthPkceFactory
{
  static async createPkcePair(): Promise<{ readonly verifier: string; readonly challenge: string }>
  {
    const crypto = SubscriptionOAuthPkceFactory.webCrypto();
    const verifierBytes = new Uint8Array(SUBSCRIPTION_OAUTH_PKCE_BYTES);
    crypto.getRandomValues(verifierBytes);
    const verifier = SubscriptionOAuthPkceFactory.base64Url(verifierBytes);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));

    return { verifier, challenge: SubscriptionOAuthPkceFactory.base64Url(new Uint8Array(digest)) };
  }

  static createState(): string
  {
    const stateBytes = new Uint8Array(SUBSCRIPTION_OAUTH_STATE_BYTES);
    SubscriptionOAuthPkceFactory.webCrypto().getRandomValues(stateBytes);

    return Array.from(stateBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  private static webCrypto(): Crypto
  {
    const crypto = globalThis.crypto;

    if (crypto === undefined || crypto.subtle === undefined) {
      throw new Error("subscription login requires a secure context (WebCrypto is unavailable)");
    }

    return crypto;
  }

  private static base64Url(bytes: Uint8Array): string
  {
    let binary = "";

    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }

    return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  }
}
