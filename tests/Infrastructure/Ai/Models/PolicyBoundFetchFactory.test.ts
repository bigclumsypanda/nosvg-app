import { describe, expect, it, vi } from "vitest";

import { SecurityError } from "@/Application/Errors/SecurityError";
import { ProviderTransportError } from "@/Application/Security/ProviderError/ProviderTransportError";
import { PolicyBoundFetchFactory } from "@/Infrastructure/Ai/Models/PolicyBoundFetchFactory";

const POLICY = {
  allowedOrigins: ["https://api.openai.com", "https://cdn.openai.com"],
  allowLocalInference: false,
};

describe("PolicyBoundFetchFactory", () => {
  it("preserves provider request headers and body for the native transport", async () => {
    const nativeFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("ok", { status: 200 }));

    const fetch = PolicyBoundFetchFactory.create(nativeFetch, POLICY);

    await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer secret", "Content-Type": "application/json" },
      body: JSON.stringify({ model: "test-model", stream: true }),
    });

    const [url, init] = nativeFetch.mock.calls[0]!;
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe(JSON.stringify({ model: "test-model", stream: true }));
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer secret");
    expect(init).toMatchObject({ maxRedirections: 0 });
  });

  it("follows a standard POST 302 redirect as a GET without replaying the body", async () => {
    const nativeFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: "https://api.openai.com/result" },
        }),
      )
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));

    await PolicyBoundFetchFactory.create(nativeFetch, POLICY)("https://api.openai.com/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "payload",
    });

    const redirectedInit = nativeFetch.mock.calls[1]?.[1];
    expect(redirectedInit?.method).toBe("GET");
    expect(redirectedInit?.body).toBeUndefined();
  });

  it("validates each redirect target and preserves the final response URL", async () => {
    const nativeFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: "https://cdn.openai.com/result" },
        }),
      )
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));

    const response = await PolicyBoundFetchFactory.create(nativeFetch, POLICY)("https://api.openai.com/start");

    expect(response.status).toBe(200);
    expect(nativeFetch).toHaveBeenCalledTimes(2);
    expect(nativeFetch).toHaveBeenLastCalledWith("https://cdn.openai.com/result", expect.objectContaining({ maxRedirections: 0 }));
  });

  it("strips credential headers when an approved redirect changes origin", async () => {
    const nativeFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 307,
          headers: { location: "https://cdn.openai.com/result" },
        }),
      )
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));

    await PolicyBoundFetchFactory.create(nativeFetch, POLICY)("https://api.openai.com/start", {
      headers: {
        Authorization: "Bearer secret",
        "X-Client-Version": "test",
      },
    });

    const redirectedInit = nativeFetch.mock.calls[1]?.[1];
    const redirectedHeaders = new Headers(redirectedInit?.headers);
    expect(redirectedHeaders.get("authorization")).toBeNull();
    expect(redirectedHeaders.get("x-client-version")).toBe("test");
  });

  it("preserves Request headers and bodies while stripping credentials on cross-origin redirects", async () => {
    const nativeFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(null, {
          status: 307,
          headers: { location: "https://cdn.openai.com/result" },
        }),
      )
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));

    const request = new Request("https://api.openai.com/start", {
      method: "POST",
      headers: {
        Authorization: "Bearer secret",
        "X-Client-Version": "test",
      },
      body: "payload",
    });

    await PolicyBoundFetchFactory.create(nativeFetch, POLICY)(request);

    const [redirectedInput, redirectedInit] = nativeFetch.mock.calls[1]!;
    expect(redirectedInput).toBe("https://cdn.openai.com/result");
    expect(redirectedInit?.method).toBe("POST");
    expect(new Headers(redirectedInit?.headers).get("authorization")).toBeNull();
    expect(new Headers(redirectedInit?.headers).get("x-client-version")).toBe("test");
    await expect(new Response(redirectedInit?.body).text()).resolves.toBe("payload");
  });

  it("rejects a redirect before a secret-bearing request can reach an unapproved origin", async () => {
    const nativeFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, {
        status: 307,
        headers: { location: "https://evil.example/collect" },
      }),
    );

    const fetch = PolicyBoundFetchFactory.create(nativeFetch, POLICY);

    await expect(fetch("https://api.openai.com/start")).rejects.toBeInstanceOf(SecurityError);
    expect(nativeFetch).toHaveBeenCalledTimes(1);
  });

  it("uses a stream idle timeout without buffering the response", async () => {
    const nativeFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller)
          {
            controller.enqueue(new TextEncoder().encode("first"));
          },
        }),
        { status: 200 },
      ),
    );

    const fetch = PolicyBoundFetchFactory.create(nativeFetch, POLICY, {
      timeouts: { streamIdleMs: 10 },
    });

    const response = await fetch("https://api.openai.com/stream");

    await expect(response.text()).rejects.toBeInstanceOf(ProviderTransportError);
  });

  it("aborts a request that does not receive response headers in time", async () => {
    vi.useFakeTimers();

    try {
      const nativeFetch = vi.fn<typeof fetch>((_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), {
            once: true,
          });
        })
      );

      const fetch = PolicyBoundFetchFactory.create(nativeFetch, POLICY, {
        timeouts: { responseMs: 10 },
      });

      const request = fetch("https://api.openai.com/slow");
      const rejection = expect(request).rejects.toMatchObject({ transportCode: "timeout" });

      await vi.advanceTimersByTimeAsync(10);
      await rejection;
    } finally {
      vi.useRealTimers();
    }
  });

  it("normalizes native transport failures without exposing the native error text", async () => {
    const nativeFetch = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error("socket failed for secret"));

    await expect(PolicyBoundFetchFactory.create(nativeFetch, POLICY)("https://api.openai.com/failure")).rejects.toMatchObject({
      transportCode: "network",
      message: "provider network request failed",
    });
  });

  it("propagates caller cancellation to the native transport and normalizes it", async () => {
    const controller = new AbortController();

    const nativeFetch = vi.fn<typeof fetch>((_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("native abort")), {
          once: true,
        });
      })
    );

    const request = PolicyBoundFetchFactory.create(nativeFetch, POLICY)("https://api.openai.com/slow", {
      signal: controller.signal,
    });

    controller.abort();

    await expect(request).rejects.toMatchObject({
      transportCode: "cancelled",
      message: "provider request was cancelled",
    });
  });
});
