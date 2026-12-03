import { describe, expect, it } from "vitest";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import { CHATGPT_REDIRECT_URI } from "@/Application/Providers/Pi/Subscription/Config/ChatGptOAuthConfig";
import { ChatGptSubscriptionStrategy } from "@/Application/Providers/Pi/Subscription/Models/ChatGptSubscriptionStrategy";
import type { SubscriptionOAuthLoginInput } from "@/Application/Providers/Pi/Subscription/Types/SubscriptionOAuthLoginInput";
import type { PiAuthEvent } from "@/Application/Providers/Pi/Types/PiAuthEvent";
import type { PiAuthInteraction } from "@/Application/Providers/Pi/Types/PiAuthInteraction";

class FakeLoopback implements OAuthLoopbackPort
{
  readonly opened: string[] = [];
  readonly cancelled: string[] = [];
  readonly requestedRedirects: (OAuthCallbackRequest | undefined)[] = [];
  callbackUrl: string | null = null;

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
    if (this.callbackUrl !== null) {
      return Promise.resolve(this.callbackUrl);
    }

    return new Promise<string>(() => undefined);
  }

  cancelOAuthCallback(sessionId: string): Promise<void>
  {
    this.cancelled.push(sessionId);

    return Promise.resolve();
  }
}

function base64Url(value: unknown): string
{
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function signedJwt(accountId: string | undefined): string
{
  const payload = accountId === undefined ? {} : { "https://api.openai.com/auth": { chatgpt_account_id: accountId } };

  return `${base64Url({ alg: "none" })}.${base64Url(payload)}.signature`;
}

function tokenResponse(access: string): Response
{
  return new Response(JSON.stringify({ access_token: access, refresh_token: "refresh-1", expires_in: 3600 }), { status: 200 });
}

function loginInput(loopback: FakeLoopback, overrides: Partial<SubscriptionOAuthLoginInput> = {}): SubscriptionOAuthLoginInput
{
  const events: PiAuthEvent[] = [];

  const interaction: PiAuthInteraction = {
    notify: (event) => {
      events.push(event);
    },
    prompt: () => new Promise<string>(() => undefined),
  };

  return {
    interaction,
    loopback,
    fetchImpl: () => Promise.resolve(tokenResponse(signedJwt("account-1"))),
    signal: new AbortController().signal,
    ...overrides,
  };
}

describe("ChatGptSubscriptionStrategy", () => {
  it("opens the Codex authorize URL with PKCE, state and the shared client", async () => {
    const loopback = new FakeLoopback();
    const events: PiAuthEvent[] = [];

    const interaction: PiAuthInteraction = {
      notify: (event) => {
        events.push(event);
      },
      prompt: () => Promise.resolve("good-code"),
    };

    const credential = await new ChatGptSubscriptionStrategy().login(loginInput(loopback, { interaction }));

    expect(loopback.opened).toHaveLength(1);
    const opened = new URL(loopback.opened[0] ?? "");
    expect(`${opened.origin}${opened.pathname}`).toBe("https://auth.openai.com/oauth/authorize");
    expect(opened.searchParams.get("client_id")).toBe("app_EMoamEEZ73f0CkXaXp7hrann");
    expect(opened.searchParams.get("code_challenge_method")).toBe("S256");
    expect(opened.searchParams.get("code_challenge") ?? "").not.toBe("");
    expect(CHATGPT_REDIRECT_URI).toBe("http://localhost:1455/auth/callback");
    expect(opened.searchParams.get("redirect_uri")).toBe(CHATGPT_REDIRECT_URI);
    expect(loopback.requestedRedirects).toEqual([{ port: 1455, path: "/auth/callback" }]);
    expect(opened.searchParams.get("originator")).toBe("pi");
    expect(events[0]).toMatchObject({ type: "auth-url", url: loopback.opened[0] });
    expect(credential).toMatchObject({ type: "oauth", access: signedJwt("account-1"), refresh: "refresh-1", accountId: "account-1" });
    expect(credential.type === "oauth" && credential.expires).toBeGreaterThan(Date.now());
    expect(loopback.cancelled).toEqual(["session-1", "session-1"]);
  });

  it("exchanges the code as an urlencoded form", async () => {
    const loopback = new FakeLoopback();
    const seen: { url?: string; init?: RequestInit } = {};

    const interaction: PiAuthInteraction = {
      notify: () => undefined,
      prompt: () => Promise.resolve("good-code"),
    };

    await new ChatGptSubscriptionStrategy().login(loginInput(loopback, {
      interaction,
      fetchImpl: (url, init) => {
        if (typeof url !== "string") {
          throw new Error("expected a string token URL");
        }

        seen.url = url;
        seen.init = init;

        return Promise.resolve(tokenResponse(signedJwt("account-1")));
      },
    }));

    expect(seen.url).toBe("https://auth.openai.com/oauth/token");
    expect(seen.init?.method).toBe("POST");
    expect(seen.init?.headers).toMatchObject({ "Content-Type": "application/x-www-form-urlencoded" });

    if (typeof seen.init?.body !== "string") {
      throw new Error("token request body is not text");
    }

    const body = new URLSearchParams(seen.init.body);
    expect(body.get("grant_type")).toBe("authorization_code");
    expect(body.get("code")).toBe("good-code");
    expect(body.get("code_verifier") ?? "").not.toBe("");
    expect(body.get("redirect_uri")).toBe(CHATGPT_REDIRECT_URI);
  });

  it("accepts a pasted callback URL without a state parameter", async () => {
    const loopback = new FakeLoopback();

    const interaction: PiAuthInteraction = {
      notify: () => undefined,
      prompt: () => Promise.resolve("http://127.0.0.1:9/callback?code=pasted-code"),
    };

    const credential = await new ChatGptSubscriptionStrategy().login(loginInput(loopback, { interaction }));

    expect(credential).toMatchObject({ refresh: "refresh-1" });
  });

  it("rejects a callback carrying an OAuth error", async () => {
    const loopback = new FakeLoopback();
    loopback.callbackUrl = "http://127.0.0.1:9/callback?error=access_denied";

    const interaction: PiAuthInteraction = {
      notify: () => undefined,
      prompt: () => new Promise<string>(() => undefined),
    };

    await expect(new ChatGptSubscriptionStrategy().login(loginInput(loopback, { interaction }))).rejects.toThrow("access_denied");
    expect(loopback.cancelled).toEqual(["session-1"]);
  });

  it("rejects a callback whose state does not match", async () => {
    const loopback = new FakeLoopback();
    loopback.callbackUrl = "http://127.0.0.1:9/callback?code=abc&state=foreign";

    const interaction: PiAuthInteraction = {
      notify: () => undefined,
      prompt: () => new Promise<string>(() => undefined),
    };

    await expect(new ChatGptSubscriptionStrategy().login(loginInput(loopback, { interaction }))).rejects.toThrow("state mismatch");
  });

  it("rejects a loopback callback without a state parameter", async () => {
    const loopback = new FakeLoopback();
    loopback.callbackUrl = "http://127.0.0.1:9/callback?code=abc";

    const interaction: PiAuthInteraction = {
      notify: () => undefined,
      prompt: () => new Promise<string>(() => undefined),
    };

    await expect(new ChatGptSubscriptionStrategy().login(loginInput(loopback, { interaction }))).rejects.toThrow("state mismatch");
  });

  it("rejects a token without the ChatGPT account claim", async () => {
    const loopback = new FakeLoopback();

    const interaction: PiAuthInteraction = {
      notify: () => undefined,
      prompt: () => Promise.resolve("good-code"),
    };

    await expect(new ChatGptSubscriptionStrategy().login(loginInput(loopback, {
      interaction,
      fetchImpl: () => Promise.resolve(tokenResponse(signedJwt(undefined))),
    }))).rejects.toThrow("account id");
  });

  it("rejects a failed token exchange without leaking the body", async () => {
    const loopback = new FakeLoopback();

    const interaction: PiAuthInteraction = {
      notify: () => undefined,
      prompt: () => Promise.resolve("good-code"),
    };

    await expect(new ChatGptSubscriptionStrategy().login(loginInput(loopback, {
      interaction,
      fetchImpl: () => Promise.resolve(new Response("bad_verifier", { status: 400 })),
    }))).rejects.toThrow("HTTP 400");
  });

  it("rejects a token response with missing fields", async () => {
    const loopback = new FakeLoopback();

    const interaction: PiAuthInteraction = {
      notify: () => undefined,
      prompt: () => Promise.resolve("good-code"),
    };

    await expect(new ChatGptSubscriptionStrategy().login(loginInput(loopback, {
      interaction,
      fetchImpl: () => Promise.resolve(new Response(JSON.stringify({ access_token: "only" }), { status: 200 })),
    }))).rejects.toThrow("missing required fields");
  });

  it("aborts an already-cancelled login before touching the loopback port", async () => {
    const loopback = new FakeLoopback();
    const controller = new AbortController();
    controller.abort();

    const interaction: PiAuthInteraction = {
      notify: () => undefined,
      prompt: () => Promise.resolve("good-code"),
    };

    await expect(new ChatGptSubscriptionStrategy().login(loginInput(loopback, { interaction, signal: controller.signal }))).rejects.toThrow();
    expect(loopback.opened).toHaveLength(0);
  });
});
