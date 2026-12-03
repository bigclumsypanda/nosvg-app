import { describe, expect, it } from "vitest";

import { REDACTED_LABEL } from "@/Application/Security/Config/RedactionConfig";
import { StringRedactor } from "@/Application/Security/Redaction/StringRedactor";

describe("isCredentialLikeField", () => {
  it("flags standard authorization/API-key header names case-insensitively", () => {
    for (
      const name of [
        "Authorization",
        "authorization",
        "Proxy-Authorization",
        "X-API-Key",
        "api-key",
        "x-auth-token",
        "x-access-token",
        "cookie",
        "set-cookie",
      ]
    ) {
      expect(StringRedactor.isCredentialLikeField(name), name).toBe(true);
    }
  });

  it("flags credential-like names in other notations", () => {
    for (
      const name of [
        "api_key",
        "apikey",
        "access_token",
        "requestToken",
        "clientSecret",
        "bearer",
        "secret",
        "password",
        "token",
      ]
    ) {
      expect(StringRedactor.isCredentialLikeField(name), name).toBe(true);
    }
  });

  it("ignores ordinary field names", () => {
    for (
      const name of [
        "content-type",
        "accept",
        "user-agent",
        "model",
        "temperature",
        "message",
      ]
    ) {
      expect(StringRedactor.isCredentialLikeField(name), name).toBe(false);
    }
  });
});

describe("redactString", () => {
  it("replaces a known secret value everywhere it appears", () => {
    const secret = "sk-proj-0123456789abcdef";
    expect(StringRedactor.redactString(`Bearer ${secret} and again ${secret}`, [secret])).toBe(`Bearer ${REDACTED_LABEL} and again ${REDACTED_LABEL}`);
  });

  it("masks Bearer and Basic authorization tokens without a known secret", () => {
    expect(StringRedactor.redactString("Authorization: Bearer abc.def.ghi")).toBe(`Authorization: Bearer ${REDACTED_LABEL}`);
    expect(StringRedactor.redactString("proxy Authorization: Basic dXNlcjpwYXNz").toLowerCase()).toContain(REDACTED_LABEL.toLowerCase());
    expect(StringRedactor.redactString("no tokens here")).toBe("no tokens here");
  });

  it("masks inline credential key=value pairs", () => {
    expect(StringRedactor.redactString("api_key=sk-1234567890")).toBe(REDACTED_LABEL);
    expect(StringRedactor.redactString('{"apiKey": "sk-live"}')).toContain(REDACTED_LABEL);
  });
});

describe("redactHeaders", () => {
  it("replaces credential-carrying headers wholesale", () => {
    const headers = {
      Authorization: "Bearer sk-abcdef",
      "X-API-Key": "sk-123456",
      "Content-Type": "application/json",
    };

    expect(StringRedactor.redactHeaders(headers)).toEqual({
      Authorization: REDACTED_LABEL,
      "X-API-Key": REDACTED_LABEL,
      "Content-Type": "application/json",
    });
  });

  it("redacts known secrets from ordinary headers too", () => {
    const secret = "sk-embedded-secret";

    expect(StringRedactor.redactHeaders({ "X-Custom": `trace ${secret}`, "X-API-Key": secret }, [secret])).toEqual({
      "X-Custom": `trace ${REDACTED_LABEL}`,
      "X-API-Key": REDACTED_LABEL,
    });
  });

  it("does not mutate the input headers", () => {
    const headers = { Authorization: "Bearer sk-x" };
    StringRedactor.redactHeaders(headers);
    expect(headers["Authorization"]).toBe("Bearer sk-x");
  });
});

describe("redactUnknown", () => {
  it("redacts credential-like keys and secret values in nested objects", () => {
    const secret = "sk-nested-secret";

    const input = {
      headers: { authorization: `Bearer ${secret}` },
      body: { message: `please use ${secret}`, apiKey: secret, content: "plain" },
      attempts: 3,
    };

    expect(StringRedactor.redactUnknown(input, [secret])).toEqual({
      headers: { authorization: REDACTED_LABEL },
      body: {
        message: `please use ${REDACTED_LABEL}`,
        apiKey: REDACTED_LABEL,
        content: "plain",
      },
      attempts: 3,
    });
  });

  it("redacts arrays recursively", () => {
    expect(StringRedactor.redactUnknown([{ token: "abc" }, "Bearer xyz"])).toEqual([
      { token: REDACTED_LABEL },
      `Bearer ${REDACTED_LABEL}`,
    ]);
  });

  it("passes non-string scalars through unchanged", () => {
    expect(StringRedactor.redactUnknown(42)).toBe(42);
    expect(StringRedactor.redactUnknown(null)).toBeNull();
    expect(StringRedactor.redactUnknown(true)).toBe(true);
  });
});
