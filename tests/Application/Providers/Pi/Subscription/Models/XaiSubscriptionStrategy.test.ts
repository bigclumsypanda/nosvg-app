import { describe, expect, it } from "vitest";

import type { OAuthLoopbackPort } from "@/Application/Ports/Interfaces/OAuthLoopbackPort";
import { XaiSubscriptionStrategy } from "@/Application/Providers/Pi/Subscription/Models/XaiSubscriptionStrategy";
import type { PiAuthEvent } from "@/Application/Providers/Pi/Types/PiAuthEvent";

function json(body: unknown, status = 200): Response
{
  return new Response(JSON.stringify(body), { status });
}

describe("XaiSubscriptionStrategy", () => {
  it("shows the device code, opens xAI's page and polls until the code is confirmed", async () => {
    const events: PiAuthEvent[] = [];
    const opened: string[] = [];
    const tokenPolls: string[] = [];

    const loopback = {
      openExternalUrl: (url: string) => {
        opened.push(url);

        return Promise.resolve();
      },
    } as unknown as OAuthLoopbackPort;

    const credential = await new XaiSubscriptionStrategy().login({
      interaction: { notify: (event) => events.push(event), prompt: () => new Promise<string>(() => undefined) },
      loopback,
      signal: new AbortController().signal,
      fetchImpl: (url, init) => {
        if ((url instanceof Request ? url.url : url.toString()).endsWith("/device/code")) {
          return Promise.resolve(json({
            device_code: "dev-1",
            user_code: "ABCD-EFGH",
            verification_uri: "https://accounts.x.ai/device",
            verification_uri_complete: "https://accounts.x.ai/device?code=ABCD-EFGH",
            expires_in: 600,
            interval: 0.001,
          }));
        }

        tokenPolls.push(new URLSearchParams(typeof init?.body === "string" ? init.body : "").get("device_code") ?? "");

        return Promise.resolve(tokenPolls.length === 1 ? json({ error: "authorization_pending" }, 400) : json({ access_token: "xai-access", refresh_token: "xai-refresh", expires_in: 3600 }));
      },
    });

    expect(events).toEqual([{ type: "device-code", userCode: "ABCD-EFGH", verificationUri: "https://accounts.x.ai/device?code=ABCD-EFGH" }]);
    expect(opened).toEqual(["https://accounts.x.ai/device?code=ABCD-EFGH"]);
    expect(tokenPolls).toEqual(["dev-1", "dev-1"]);
    expect(credential).toMatchObject({ type: "oauth", access: "xai-access", refresh: "xai-refresh" });
  });

  it("refuses a verification page that is not https", async () => {
    const loopback = { openExternalUrl: () => Promise.resolve() } as unknown as OAuthLoopbackPort;

    await expect(new XaiSubscriptionStrategy().login({
      interaction: { notify: () => undefined, prompt: () => new Promise<string>(() => undefined) },
      loopback,
      signal: new AbortController().signal,
      fetchImpl: () => Promise.resolve(json({ device_code: "d", user_code: "u", verification_uri: "javascript:alert(1)", expires_in: 600 })),
    })).rejects.toThrow(/untrusted verification page/u);
  });
});
