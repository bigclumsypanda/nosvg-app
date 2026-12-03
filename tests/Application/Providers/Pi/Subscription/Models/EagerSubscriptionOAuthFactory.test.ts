import type { OAuthCredential, ProviderAuthInteraction } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import type { ProviderFetch } from "@/Application/Ports/Types/ProviderFetch";
import { EagerSubscriptionOAuthFactory } from "@/Application/Providers/Pi/Subscription/Models/EagerSubscriptionOAuthFactory";

function base64Url(value: unknown): string
{
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function signedJwt(accountId: string | undefined): string
{
  const payload = accountId === undefined ? {} : { "https://api.openai.com/auth": { chatgpt_account_id: accountId } };

  return `${base64Url({ alg: "none" })}.${base64Url(payload)}.signature`;
}

function tokenResponse(access: string, refresh: string): Response
{
  return new Response(JSON.stringify({ access_token: access, refresh_token: refresh, expires_in: 3600 }), { status: 200 });
}

function storedCredential(): OAuthCredential
{
  return { type: "oauth", access: "old-access", refresh: "old-refresh", expires: 1 };
}

describe("EagerSubscriptionOAuthFactory", () => {
  it("selects the flow by profile kind with the built-in provider id as fallback", () => {
    const fetchImpl: ProviderFetch = () => Promise.reject(new Error("must not fetch"));

    expect(EagerSubscriptionOAuthFactory.forProvider("codex", "profile-codex", fetchImpl)?.name).toBe("OpenAI (ChatGPT Plus/Pro)");
    expect(EagerSubscriptionOAuthFactory.forProvider("openai-compatible", "openai-codex", fetchImpl)?.name).toBe("OpenAI (ChatGPT Plus/Pro)");
    expect(EagerSubscriptionOAuthFactory.forProvider("anthropic", "profile-anthropic", fetchImpl)?.name).toBe("Anthropic (Claude Pro/Max)");
    expect(EagerSubscriptionOAuthFactory.forProvider("openai-compatible", "anthropic", fetchImpl)?.name).toBe("Anthropic (Claude Pro/Max)");
    expect(EagerSubscriptionOAuthFactory.forProvider("openai", "openai", fetchImpl)).toBeUndefined();
    expect(EagerSubscriptionOAuthFactory.forProvider("local", "local", fetchImpl)).toBeUndefined();
  });

  it("derives request auth from the access token without any import", async () => {
    const fetchImpl: ProviderFetch = () => Promise.reject(new Error("must not fetch"));

    await expect(EagerSubscriptionOAuthFactory.codex(fetchImpl).toAuth(storedCredential())).resolves.toEqual({ apiKey: "old-access" });
    await expect(EagerSubscriptionOAuthFactory.anthropic(fetchImpl).toAuth(storedCredential())).resolves.toEqual({ apiKey: "old-access" });
  });

  it("never runs interactive login through Pi", async () => {
    const fetchImpl: ProviderFetch = () => Promise.reject(new Error("must not fetch"));

    const interaction: ProviderAuthInteraction = {
      signal: new AbortController().signal,
      prompt: () => Promise.reject(new Error("must not prompt")),
      notify: () => undefined,
    };

    await expect(EagerSubscriptionOAuthFactory.codex(fetchImpl).login(interaction)).rejects.toThrow("auth helper");
  });

  it("refreshes Codex tokens as an urlencoded form and keeps the account id", async () => {
    const seen: { url?: unknown; init?: RequestInit } = {};

    const fetchImpl: ProviderFetch = (url, init) => {
      seen.url = url;
      seen.init = init;

      return Promise.resolve(tokenResponse(signedJwt("account-2"), "refresh-2"));
    };

    const signal = new AbortController().signal;

    const credential = await EagerSubscriptionOAuthFactory.codex(fetchImpl).refresh(storedCredential(), signal);

    expect(seen.url).toBe("https://auth.openai.com/oauth/token");
    expect(seen.init?.method).toBe("POST");
    expect(seen.init?.headers).toMatchObject({ "Content-Type": "application/x-www-form-urlencoded" });
    expect(seen.init?.signal).toBe(signal);

    const body = new URLSearchParams(seen.init?.body as string);
    expect(body.get("grant_type")).toBe("refresh_token");
    expect(body.get("refresh_token")).toBe("old-refresh");
    expect(body.get("client_id")).toBe("app_EMoamEEZ73f0CkXaXp7hrann");
    expect(credential).toMatchObject({ type: "oauth", refresh: "refresh-2", accountId: "account-2" });
    expect(credential.expires).toBeGreaterThan(Date.now());
    expect(credential.expires).toBeLessThanOrEqual(Date.now() + 3600 * 1000);
  });

  it("refreshes Claude tokens as JSON without a state parameter", async () => {
    const seen: { url?: unknown; init?: RequestInit } = {};

    const fetchImpl: ProviderFetch = (url, init) => {
      seen.url = url;
      seen.init = init;

      return Promise.resolve(tokenResponse("new-access", "new-refresh"));
    };

    const credential = await EagerSubscriptionOAuthFactory.anthropic(fetchImpl).refresh(storedCredential(), new AbortController().signal);

    expect(seen.url).toBe("https://platform.claude.com/v1/oauth/token");
    expect(seen.init?.headers).toMatchObject({ "Content-Type": "application/json" });

    const body = JSON.parse(seen.init?.body as string) as Record<string, unknown>;

    expect(body).toMatchObject({
      grant_type: "refresh_token",
      client_id: "9d1c250a-e61b-44d9-88ed-5944d1962f0e",
      refresh_token: "old-refresh",
    });

    expect("state" in body).toBe(false);
    expect(credential).toMatchObject({ type: "oauth", access: "new-access", refresh: "new-refresh" });
  });

  it("rejects a failed refresh without leaking the body", async () => {
    const fetchImpl: ProviderFetch = () => Promise.resolve(new Response("invalid_grant", { status: 400 }));

    await expect(EagerSubscriptionOAuthFactory.codex(fetchImpl).refresh(storedCredential(), new AbortController().signal)).rejects.toThrow("HTTP 400");
    await expect(EagerSubscriptionOAuthFactory.anthropic(fetchImpl).refresh(storedCredential(), new AbortController().signal)).rejects.toThrow("HTTP 400");
  });

  it("rejects a refreshed Codex token without the account claim", async () => {
    const fetchImpl: ProviderFetch = () => Promise.resolve(tokenResponse(signedJwt(undefined), "refresh-2"));

    await expect(EagerSubscriptionOAuthFactory.codex(fetchImpl).refresh(storedCredential(), new AbortController().signal)).rejects.toThrow("account id");
  });
});
