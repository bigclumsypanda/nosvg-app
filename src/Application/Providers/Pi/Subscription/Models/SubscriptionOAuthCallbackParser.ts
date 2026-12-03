export class SubscriptionOAuthCallbackParser
{
  static parseCallbackUrl(url: string, state: string): string
  {
    let parsed: URL;

    try {
      parsed = new URL(url);
    } catch {
      throw new Error("subscription login received an invalid callback URL");
    }

    const failure = parsed.searchParams.get("error");

    if (failure !== null) {
      throw new Error(`subscription login was rejected (${failure})`);
    }

    const code = parsed.searchParams.get("code");

    if (code === null || code === "") {
      throw new Error("subscription login callback is missing an authorization code");
    }

    if (parsed.searchParams.get("state") !== state) {
      throw new Error("subscription login state mismatch");
    }

    return code;
  }

  static parseManualCode(text: string, state: string): string
  {
    const trimmed = text.trim();

    if (trimmed === "") {
      throw new Error("subscription login code is empty");
    }

    try {
      const parsed = new URL(trimmed);
      const code = parsed.searchParams.get("code");

      if (code !== null && code !== "") {
        SubscriptionOAuthCallbackParser.verifyState(parsed.searchParams.get("state"), state);

        return code;
      }
    } catch {
    }

    const queryStart = trimmed.indexOf("?");
    const fragment = queryStart >= 0 ? trimmed.slice(queryStart + 1) : trimmed;

    if (fragment.includes("code=")) {
      const params = new URLSearchParams(fragment);
      const code = params.get("code");

      if (code !== null && code !== "") {
        SubscriptionOAuthCallbackParser.verifyState(params.get("state"), state);

        return code;
      }
    }

    // A bare code has no `state`; CSRF protection relies on it being single-use and bound to our PKCE verifier.
    return trimmed;
  }

  private static verifyState(received: string | null, expected: string): void
  {
    if (received !== null && received !== expected) {
      throw new Error("subscription login state mismatch");
    }
  }
}
