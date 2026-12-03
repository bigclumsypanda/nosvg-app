import type { Credential, MutableModels, OAuthCredential } from "@earendil-works/pi-ai";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import type { PiAuthHelperLoginInput } from "@/Application/Providers/Pi/Interfaces/PiAuthHelperPort";
import type { PiAuthInteraction } from "@/Application/Providers/Pi/Types/PiAuthInteraction";
import { PiAuthHelperFactory } from "@/Infrastructure/Ai/Pi/Models/PiAuthHelperFactory";
import type { PiProviderRegistrar } from "@/Infrastructure/Ai/Pi/Models/PiProviderRegistrar";

class FakeLoopback implements OAuthLoopbackPort
{
  openExternalUrl(): Promise<void>
  {
    return Promise.resolve();
  }

  beginOAuthCallback(request?: OAuthCallbackRequest): Promise<{ readonly sessionId: string; readonly redirectUrl: string }>
  {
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

const CODEX_PROFILE: ProviderProfile = {
  id: "profile-codex",
  name: "ChatGPT",
  kind: "codex",
  baseUrl: "https://chatgpt.com/backend-api",
};

function base64Url(value: unknown): string
{
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function codexJwt(): string
{
  const payload = { "https://api.openai.com/auth": { chatgpt_account_id: "account-1" } };

  return `${base64Url({ alg: "none" })}.${base64Url(payload)}.signature`;
}

function dependencies(overrides: {
  readonly profile?: ProviderProfile | undefined;
  readonly oauth?: { readonly refresh: (credential: OAuthCredential, signal: AbortSignal) => Promise<Credential> } | undefined;
} = {})
{
  const models = {
    getProvider: () => overrides.oauth === undefined ? undefined : { auth: { oauth: overrides.oauth } },
  } as unknown as MutableModels;

  const registrar = {
    profile: () => (overrides.profile === undefined ? CODEX_PROFILE : overrides.profile),
  } as unknown as PiProviderRegistrar;

  const loopback = new FakeLoopback();

  const interaction: PiAuthInteraction = {
    notify: () => undefined,
    prompt: () => Promise.resolve("good-code"),
  };

  const input: PiAuthHelperLoginInput = {
    providerId: CODEX_PROFILE.id,
    interaction,
    signal: new AbortController().signal,
  };

  return { models, registrar, loopback, input };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PiAuthHelperFactory", () => {
  it("runs the codex strategy login and returns the OAuth credential", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response(JSON.stringify({ access_token: codexJwt(), refresh_token: "refresh-1", expires_in: 3600 }), { status: 200 })));
    const { models, registrar, loopback, input } = dependencies();
    const helper = PiAuthHelperFactory.create({ models, registrar, loopback });

    const credential = await helper.login(input);

    expect(credential).toMatchObject({ type: "oauth", refresh: "refresh-1", accountId: "account-1" });
  });

  it("rejects login for kinds without a subscription flow", async () => {
    const openai: ProviderProfile = { ...CODEX_PROFILE, kind: "openai", baseUrl: "https://api.openai.com" };
    const { models, registrar, loopback, input } = dependencies({ profile: openai });
    const helper = PiAuthHelperFactory.create({ models, registrar, loopback });

    await expect(helper.login(input)).rejects.toThrow("no subscription login");
  });

  it("rejects login for an unregistered provider", async () => {
    const { models, loopback, input } = dependencies();
    const registrar = { profile: () => undefined } as unknown as PiProviderRegistrar;
    const helper = PiAuthHelperFactory.create({ models, registrar, loopback });

    await expect(helper.login(input)).rejects.toThrow("no provider profile is registered");
  });

  it("fails closed when the token endpoint is outside the profile policy", async () => {
    const offPolicy: ProviderProfile = { ...CODEX_PROFILE, baseUrl: "https://evil.example.com" };
    const { models, registrar, loopback, input } = dependencies({ profile: offPolicy });

    const providerHttp = {
      createFetch: () => {
        throw new Error("must not reach the native transport on policy failure");
      },
    } as unknown as import("@/Application/Ports/Interfaces/ProviderHttpPort").ProviderHttpPort;

    const helper = PiAuthHelperFactory.create({ models, registrar, loopback, providerHttp });

    await expect(helper.login(input)).rejects.toThrow("destination policy");
  });

  it("delegates refresh to Pi's provider-owned OAuth implementation", async () => {
    const refreshed: OAuthCredential = { type: "oauth", access: "new-access", refresh: "new-refresh", expires: 123 };
    const stored: OAuthCredential = { type: "oauth", access: "old-access", refresh: "old-refresh", expires: 1 };

    const { models, registrar, loopback } = dependencies({
      oauth: { refresh: () => Promise.resolve(refreshed) },
    });

    const helper = PiAuthHelperFactory.create({ models, registrar, loopback });

    await expect(helper.refresh(CODEX_PROFILE.id, stored, new AbortController().signal)).resolves.toBe(refreshed);
  });

  it("rejects refresh of a non-OAuth credential", async () => {
    const { models, registrar, loopback } = dependencies({
      oauth: { refresh: () => Promise.resolve(undefined as unknown as Credential) },
    });

    const helper = PiAuthHelperFactory.create({ models, registrar, loopback });

    await expect(helper.refresh(CODEX_PROFILE.id, { type: "api_key", key: "k" }, new AbortController().signal)).rejects.toThrow("requires an OAuth credential");
  });

  it("rejects refresh when the provider declares no subscription auth", async () => {
    const stored: OAuthCredential = { type: "oauth", access: "a", refresh: "r", expires: 1 };
    const { models, registrar, loopback } = dependencies({ oauth: undefined });
    const helper = PiAuthHelperFactory.create({ models, registrar, loopback });

    await expect(helper.refresh(CODEX_PROFILE.id, stored, new AbortController().signal)).rejects.toThrow("no subscription auth");
  });
});
