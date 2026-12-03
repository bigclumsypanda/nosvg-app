import { describe, expect, it } from "vitest";

import type { ProviderErrorDiagnostic } from "@/Application/Security/Interfaces/ProviderErrorDiagnostic";
import { ProviderErrorNormalizer } from "@/Application/Security/ProviderError/ProviderErrorNormalizer";
import { ProviderOperationError } from "@/Application/Security/ProviderError/ProviderOperationError";
import { ProviderTransportError } from "@/Application/Security/ProviderError/ProviderTransportError";

const BASE_DIAGNOSTIC: ProviderErrorDiagnostic = {
  message: "provider failed",
  requestHeaders: {},
  code: "unsupported_feature",
  retryable: false,
  capability: "image-input",
};

describe("normalizeProviderError", () => {
  it("classifies malformed provider responses separately from network failures", () => {
    expect(ProviderErrorNormalizer.normalize(new Error("provider returned malformed JSON")).code).toBe("malformed_response");
  });

  it("normalizes transport cancellation and timeout categories", () => {
    expect(ProviderErrorNormalizer.normalize(new ProviderTransportError("cancelled", "cancelled")).code).toBe("cancelled");
    expect(ProviderErrorNormalizer.normalize(new ProviderTransportError("timeout", "timeout")).code).toBe("timeout");
  });

  it("retains an already-normalized adapter category while applying request context", () => {
    const diagnostic = ProviderErrorNormalizer.normalize(new ProviderOperationError(BASE_DIAGNOSTIC), {
      providerKind: "openai",
      operation: "generate",
      requestId: "request-1",
    });

    expect(diagnostic).toMatchObject({
      code: "unsupported_feature",
      providerKind: "openai",
      operation: "generate",
      requestId: "request-1",
      capability: "image-input",
    });
  });

  it("keeps unrelated invalid requests out of capability evidence", () => {
    const diagnostic = ProviderErrorNormalizer.normalize(Object.assign(new Error("bad request"), { status: 400 }), { operation: "generate" });

    expect(diagnostic.category).toBe("invalid_request");
    expect(diagnostic.capability).toBeUndefined();
  });

  it.each(
    [
      [
        "authentication",
        Object.assign(new Error("invalid credential"), { status: 401 }),
        "authentication",
      ],
      [
        "authorization",
        Object.assign(new Error("forbidden project"), { status: 403 }),
        "authorization",
      ],
      ["rate limit", Object.assign(new Error("slow down"), { status: 429 }), "rate_limit"],
      ["quota", Object.assign(new Error("quota exhausted"), { status: 403 }), "rate_limit"],
      [
        "unknown model",
        Object.assign(new Error("model does not exist"), { status: 404 }),
        "unknown_model",
      ],
      [
        "unsupported capability",
        Object.assign(new Error("image input unsupported"), { status: 400 }),
        "unsupported_capability",
      ],
      [
        "invalid request",
        Object.assign(new Error("bad JSON request"), { status: 400 }),
        "invalid_request",
      ],
      [
        "context limit",
        Object.assign(new Error("context length exceeded"), { status: 400 }),
        "context_limit",
      ],
      [
        "output limit",
        Object.assign(new Error("max output tokens exceeded"), { status: 400 }),
        "output_limit",
      ],
      ["timeout", new ProviderTransportError("timeout", "timeout"), "timeout"],
      ["connectivity", new ProviderTransportError("network", "network"), "connectivity"],
      ["TLS", new ProviderTransportError("tls", "TLS failure"), "tls"],
      [
        "stream interruption",
        new ProviderTransportError("stream_interrupted", "stream interrupted"),
        "stream_interrupted",
      ],
      ["malformed", new Error("provider returned malformed JSON"), "malformed"],
      ["5xx", Object.assign(new Error("overloaded"), { status: 503 }), "server_error"],
      ["cancellation", new ProviderTransportError("cancelled", "cancelled"), "cancellation"],
      ["local offline", new Error("connection refused"), "local_offline"],
    ] as const,
  )("classifies %s", (_name, raw, category) => {
    const diagnostic = ProviderErrorNormalizer.normalize(raw, {
      operation: "generate",
      localEndpoint: category === "local_offline",
    });

    expect(diagnostic.category).toBe(category);
  });

  it("extracts Retry-After seconds and recommends context recovery", () => {
    const diagnostic = ProviderErrorNormalizer.normalize(
      Object.assign(new Error("too many requests"), {
        status: 429,
        headers: { "Retry-After": "2" },
        body: { prompt: "a private prompt", error: { message: "retry later" } },
      }),
      { nowMs: 1_000 },
    );

    expect(diagnostic).toMatchObject({
      category: "rate_limit",
      retryAfterMs: 2_000,
      suggestedAction: "retry",
    });

    expect(JSON.stringify(diagnostic)).not.toContain("private prompt");
    expect(ProviderErrorNormalizer.normalize(new Error("context length exceeded")).suggestedAction).toBe("narrow-context");
  });
});
