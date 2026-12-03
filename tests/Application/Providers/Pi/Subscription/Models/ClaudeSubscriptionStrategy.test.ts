import { describe, expect, it } from "vitest";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import { CLAUDE_REDIRECT_URI } from "@/Application/Providers/Pi/Subscription/Config/ClaudeOAuthConfig";
import { ClaudeSubscriptionStrategy } from "@/Application/Providers/Pi/Subscription/Models/ClaudeSubscriptionStrategy";
import type { SubscriptionOAuthLoginInput } from "@/Application/Providers/Pi/Subscription/Types/SubscriptionOAuthLoginInput";
import type { PiAuthEvent } from "@/Application/Providers/Pi/Types/PiAuthEvent";
import type { PiAuthInteraction } from "@/Application/Providers/Pi/Types/PiAuthInteraction";

class FakeLoopback implements OAuthLoopbackPort
{
  readonly opened: string[] = [];
  readonly requestedRedirects: (OAuthCallbackRequest | undefined)[] = [];

  openExternalUrl(url: string): Promise<void>
  {
    this.opened.push(url);

    return Promise.resolve();
  }

  beginOAuthCallback(request?: OAuthCallbackRequest): Promise<{ readonly sessionId: string; readonly redirectUrl: string }>
  {
    this.requestedRedirects.push(request);
    const port = request?.port ?? 9;
    const path = request?.path ?? "/callback";
    const host = request?.port === undefined ? "127.0.0.1" : "localhost";

    return Promise.resolve({ sessionId: "session-1", redirectUrl: `http://${host}:${port}${path}` });
  }

  awaitOAuthCallback(): Promise<string>
  {
    return new Promise<string>(() => undefined);
  }

  cancelOAuthCallback(): Promise<void>
  {
    return Promise.resolve();
  }
}

function tokenResponse(): Response
{
  return new Response(JSON.stringify({ access_token: "sk-ant-oat01-test", refresh_token: "sk-ant-oar01-test", expires_in: 3600 }), { status: 200 });
}

describe("ClaudeSubscriptionStrategy", () => {
  it("opens the Claude authorize URL with the subscription scopes", async () => {
    const loopback = new FakeLoopback();
    const events: PiAuthEvent[] = [];

    const interaction: PiAuthInteraction = {
      notify: (event) => {
        events.push(event);
      },
      prompt: () => Promise.resolve("good-code"),
    };

    const credential = await new ClaudeSubscriptionStrategy().login({
      interaction,
      loopback,
      fetchImpl: () => Promise.resolve(tokenResponse()),
      signal: new AbortController().signal,
    });

    expect(loopback.opened).toHaveLength(1);
    const opened = new URL(loopback.opened[0] ?? "");
    expect(`${opened.origin}${opened.pathname}`).toBe("https://claude.ai/oauth/authorize");
    expect(opened.searchParams.get("code")).toBe("true");
    expect(CLAUDE_REDIRECT_URI).toBe("http://localhost:53692/callback");
    expect(opened.searchParams.get("redirect_uri")).toBe(CLAUDE_REDIRECT_URI);
    expect(loopback.requestedRedirects).toEqual([{ port: 53692, path: "/callback" }]);
    expect(opened.searchParams.get("client_id")).toBe("9d1c250a-e61b-44d9-88ed-5944d1962f0e");
    expect(opened.searchParams.get("response_type")).toBe("code");
    expect(opened.searchParams.get("code_challenge_method")).toBe("S256");
    expect(opened.searchParams.get("scope")).toContain("user:inference");
    expect(events[0]).toMatchObject({ type: "auth-url" });
    expect(credential).toMatchObject({ type: "oauth", access: "sk-ant-oat01-test", refresh: "sk-ant-oar01-test" });
    expect(credential.type === "oauth" && credential.expires).toBeGreaterThan(Date.now());
  });

  it("exchanges the code as JSON against the platform token endpoint", async () => {
    const loopback = new FakeLoopback();
    const seen: { url?: string; init?: RequestInit } = {};

    const interaction: PiAuthInteraction = {
      notify: () => undefined,
      prompt: () => Promise.resolve("good-code"),
    };

    const input: SubscriptionOAuthLoginInput = {
      interaction,
      loopback,
      fetchImpl: (url, init) => {
        if (typeof url !== "string") {
          throw new Error("expected a string token URL");
        }

        seen.url = url;
        seen.init = init;

        return Promise.resolve(tokenResponse());
      },
      signal: new AbortController().signal,
    };

    await new ClaudeSubscriptionStrategy().login(input);

    expect(seen.url).toBe("https://platform.claude.com/v1/oauth/token");
    expect(seen.init?.headers).toMatchObject({ "Content-Type": "application/json" });

    if (typeof seen.init?.body !== "string") {
      throw new Error("token request body is not text");
    }

    expect(JSON.parse(seen.init.body)).toMatchObject({
      grant_type: "authorization_code",
      client_id: "9d1c250a-e61b-44d9-88ed-5944d1962f0e",
      code: "good-code",
      redirect_uri: CLAUDE_REDIRECT_URI,
    });

    const body = JSON.parse(seen.init.body) as Record<string, unknown>;
    expect(typeof body["code_verifier"]).toBe("string");
    expect(typeof body["state"]).toBe("string");
  });
});
