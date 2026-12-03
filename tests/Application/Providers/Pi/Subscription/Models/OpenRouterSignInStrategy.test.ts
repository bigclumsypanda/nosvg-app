import { describe, expect, it } from "vitest";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import type { OAuthCallbackRequest } from "@/Application/Ports/Types/OAuthCallbackRequest";
import { OpenRouterSignInStrategy } from "@/Application/Providers/Pi/Subscription/Models/OpenRouterSignInStrategy";

class CallbackLoopback implements OAuthLoopbackPort
{
  readonly opened: string[] = [];
  redirect = "";

  openExternalUrl(url: string): Promise<void>
  {
    this.opened.push(url);

    return Promise.resolve();
  }

  beginOAuthCallback(request?: OAuthCallbackRequest): Promise<{ readonly sessionId: string; readonly redirectUrl: string }>
  {
    this.redirect = `http://127.0.0.1:41234${request?.path ?? "/callback"}`;

    return Promise.resolve({ sessionId: "session-1", redirectUrl: this.redirect });
  }

  awaitOAuthCallback(): Promise<string>
  {
    return Promise.resolve(`${this.redirect}?code=router-code`);
  }

  cancelOAuthCallback(): Promise<void>
  {
    return Promise.resolve();
  }
}

describe("OpenRouterSignInStrategy", () => {
  it("trades the browser's code for an API key kept as the profile's key", async () => {
    const loopback = new CallbackLoopback();
    const requests: { readonly url: string; readonly body: unknown }[] = [];

    const credential = await new OpenRouterSignInStrategy().login({
      interaction: { notify: () => undefined, prompt: () => new Promise<string>(() => undefined) },
      loopback,
      signal: new AbortController().signal,
      fetchImpl: (url, init) => {
        requests.push({ url: url instanceof Request ? url.url : url.toString(), body: JSON.parse(typeof init?.body === "string" ? init.body : "null") as unknown });

        return Promise.resolve(new Response(JSON.stringify({ key: "sk-or-v1-test" }), { status: 200 }));
      },
    });

    const opened = new URL(loopback.opened[0] ?? "");

    expect(`${opened.origin}${opened.pathname}`).toBe("https://openrouter.ai/auth");
    expect(opened.searchParams.get("callback_url")).toMatch(/^http:\/\/127\.0\.0\.1:41234\/oauth\/callback\/[0-9a-f-]{36}$/u);
    expect(opened.searchParams.get("code_challenge_method")).toBe("S256");
    expect(requests).toEqual([{ url: "https://openrouter.ai/api/v1/auth/keys", body: expect.objectContaining({ code: "router-code", code_challenge_method: "S256" }) as unknown }]);
    expect(credential).toEqual({ type: "api_key", key: "sk-or-v1-test" });
  });
});
