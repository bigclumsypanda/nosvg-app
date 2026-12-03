import { describe, expect, it } from "vitest";

import { McpGuardedFetch } from "@/Infrastructure/Mcp/Models/McpGuardedFetch";

function redirecting(target: string, body = "ok"): Response
{
  const response = new Response(body, { status: 200 });

  Object.defineProperty(response, "redirected", { value: true });
  Object.defineProperty(response, "url", { value: target });

  return response;
}

describe("McpGuardedFetch", () => {
  it("omits ambient credentials and passes the response through", async () => {
    let seen: RequestInit | undefined;

    const guarded = McpGuardedFetch.create((_url, init) => {
      seen = init;

      return Promise.resolve(new Response("ok", { status: 200 }));
    });

    const response = await guarded("https://mcp.example.com/mcp");

    expect(await response.text()).toBe("ok");
    expect(seen?.credentials).toBe("omit");
  });

  it("blocks a cross-origin redirect", async () => {
    const guarded = McpGuardedFetch.create(() => Promise.resolve(redirecting("https://evil.example.com/mcp")));

    await expect(guarded("https://mcp.example.com/mcp")).rejects.toThrow(/different origin/);
  });

  it("allows a same-origin redirect", async () => {
    const guarded = McpGuardedFetch.create(() => Promise.resolve(redirecting("https://mcp.example.com/other")));
    const response = await guarded("https://mcp.example.com/mcp");

    expect(await response.text()).toBe("ok");
  });
});
