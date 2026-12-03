import { describe, expect, it } from "vitest";

import type { McpOAuthInteractionPort } from "@/Application/Mcp/Interfaces/McpOAuthInteractionPort";
import type { McpOAuthSession } from "@/Application/Mcp/Interfaces/McpOAuthSession";
import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import { McpOAuthClientProvider } from "@/Infrastructure/Mcp/Models/McpOAuthClientProvider";
import { NativeMcpOAuthInteraction } from "@/Infrastructure/Mcp/Models/NativeMcpOAuthInteraction";
import { SdkMcpClientFactory } from "@/Infrastructure/Mcp/Models/SdkMcpClientFactory";

import { FakeMcpClientFactory } from "@test/Fakes/FakeMcpClientFactory";
import { FakeMcpSecretStore } from "@test/Fakes/FakeMcpSecretStore";

const handlers = {
  onToolsChanged: () => undefined,
  onError: () => undefined,
  onClosed: () => undefined,
};

class FakeSession implements McpOAuthSession
{
  readonly redirectUrl = "http://127.0.0.1:1234/callback";
  readonly opened: string[] = [];
  private readonly callbackUrl: string;

  constructor(callbackUrl: string)
  {
    this.callbackUrl = callbackUrl;
  }

  authorize(authorizationUrl: string): Promise<string>
  {
    this.opened.push(authorizationUrl);

    return Promise.resolve(this.callbackUrl);
  }
}

function provider(session: McpOAuthSession, secrets = new FakeMcpSecretStore()): McpOAuthClientProvider
{
  return new McpOAuthClientProvider({ scope: "tracker", session, secretStore: secrets });
}

describe("McpOAuthClientProvider", () => {
  it("stores client registration, tokens, verifier and discovery state in the secure store", async () => {
    const secrets = new FakeMcpSecretStore();
    const client = provider(new FakeSession("http://127.0.0.1:1234/callback"), secrets);

    expect(client.redirectUrl).toBe("http://127.0.0.1:1234/callback");
    expect(await client.clientInformation()).toBeUndefined();

    await client.saveClientInformation({ client_id: "client-1" });
    await client.saveTokens({ access_token: "token-1", token_type: "Bearer" });
    await client.saveCodeVerifier("verifier-1");
    await client.saveDiscoveryState({ authorizationServerUrl: "https://auth.example.com" });

    expect(await client.clientInformation()).toEqual({ client_id: "client-1" });
    expect(await client.tokens()).toEqual({ access_token: "token-1", token_type: "Bearer" });
    expect(await client.codeVerifier()).toBe("verifier-1");
    expect(await client.discoveryState()).toEqual({ authorizationServerUrl: "https://auth.example.com" });
  });

  it("delegates the redirect and captures the authorization code when state matches", async () => {
    const session = new FakeSession("http://127.0.0.1:1234/callback?code=abc&state=xyz");
    const client = provider(session);

    await client.redirectToAuthorization(new URL("https://auth.example.com/authorize?x=1&state=xyz"));

    expect(session.opened).toEqual(["https://auth.example.com/authorize?x=1&state=xyz"]);
    expect(client.takeAuthorizationCode()).toBe("abc");
    expect(client.takeAuthorizationCode()).toBeNull();
  });

  it("never opens a sign-in while a call that forbids interaction runs, and opens it again afterwards", async () => {
    const session = new FakeSession("http://127.0.0.1:1234/callback?state=s1&code=c1");
    const client = provider(session);
    const url = new URL("https://auth.example.com/authorize?state=s1");

    await expect(client.withoutInteraction(() => client.redirectToAuthorization(url))).rejects.toThrow("sign in again");
    expect(session.opened).toEqual([]);

    await client.redirectToAuthorization(url);

    expect(session.opened).toEqual([url.toString()]);
  });

  it("rejects a callback whose state does not match the authorization request", async () => {
    const session = new FakeSession("http://127.0.0.1:1234/callback?code=abc&state=attacker-supplied");
    const client = provider(session);

    await client.redirectToAuthorization(new URL("https://auth.example.com/authorize?x=1&state=xyz"));

    expect(() => client.takeAuthorizationCode()).toThrow("oauth callback state mismatch");
  });
});

describe("NativeMcpOAuthInteraction", () => {
  it("prepares a loopback session and opens the browser for the authorization URL", async () => {
    const opened: string[] = [];

    const port: OAuthLoopbackPort = {
      openExternalUrl: (url) => {
        opened.push(url);

        return Promise.resolve();
      },
      beginOAuthCallback: () => Promise.resolve({ sessionId: "session-1", redirectUrl: "http://127.0.0.1:5/callback" }),
      awaitOAuthCallback: () => Promise.resolve("http://127.0.0.1:5/callback?code=xyz&state=s"),
      cancelOAuthCallback: () => Promise.resolve(),
    };

    const interaction: McpOAuthInteractionPort = new NativeMcpOAuthInteraction(port);
    const session = await interaction.prepare();

    expect(session.redirectUrl).toBe("http://127.0.0.1:5/callback");
    expect(await session.authorize("https://auth.example.com/authorize")).toBe("http://127.0.0.1:5/callback?code=xyz&state=s");
    expect(opened).toEqual(["https://auth.example.com/authorize"]);
  });

  it("cancels the native loopback session when the wait fails", async () => {
    const cancelled: string[] = [];

    const port: OAuthLoopbackPort = {
      openExternalUrl: () => Promise.resolve(),
      beginOAuthCallback: () => Promise.resolve({ sessionId: "session-2", redirectUrl: "http://127.0.0.1:5/callback" }),
      awaitOAuthCallback: () => Promise.reject(new Error("oauth callback timed out")),
      cancelOAuthCallback: (sessionId) => {
        cancelled.push(sessionId);

        return Promise.resolve();
      },
    };

    const interaction: McpOAuthInteractionPort = new NativeMcpOAuthInteraction(port);
    const session = await interaction.prepare();

    await expect(session.authorize("https://auth.example.com/authorize")).rejects.toThrow("oauth callback timed out");
    expect(cancelled).toEqual(["session-2"]);
  });
});

describe("SdkMcpClientFactory OAuth", () => {
  it("reports oauth-requires-helper when no interaction boundary is configured", async () => {
    const factory = new SdkMcpClientFactory();

    await expect(factory.connect({ config: FakeMcpClientFactory.serverConfig({ authMode: "oauth", secretRef: "tracker" }), authToken: null }, handlers)).rejects.toThrow("oauth-requires-helper");
  });
});
