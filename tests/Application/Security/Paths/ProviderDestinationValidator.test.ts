import { describe, expect, it } from "vitest";

import { SecurityError } from "@/Application/Errors/SecurityError";
import type { ProviderDestinationPolicy } from "@/Application/Security/Interfaces/ProviderDestinationPolicy";
import { ProviderDestinationValidator } from "@/Application/Security/Paths/ProviderDestinationValidator";

const HOSTED_POLICY: ProviderDestinationPolicy = {
  allowedOrigins: ["https://api.openai.com", "https://api.anthropic.com"],
  allowLocalInference: true,
};

const NO_LOCAL_POLICY: ProviderDestinationPolicy = {
  allowedOrigins: ["https://api.openai.com"],
  allowLocalInference: false,
};

function expectInvalid(fn: () => unknown, url: string): SecurityError
{
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(SecurityError);
    const security = error as SecurityError;
    expect(security.code).toBe("destination.invalid");
    expect(security.detail).toBe(url);

    return security;
  }

  throw new Error(`expected destination.invalid for '${url}', but it was accepted`);
}

describe("validateDestination — URL policy", () => {
  it("accepts an explicitly configured hosted provider origin", () => {
    const destination = ProviderDestinationValidator.validateDestination("https://api.openai.com/v1/chat/completions", HOSTED_POLICY);
    expect(destination.origin).toBe("https://api.openai.com");
    expect(destination.host).toBe("api.openai.com");
    expect(destination.isLocalInference).toBe(false);
  });

  it("normalizes default ports so https://host == https://host:443", () => {
    expect(ProviderDestinationValidator.validateDestination("https://api.openai.com:443/v1", HOSTED_POLICY).origin).toBe("https://api.openai.com");
    expect(ProviderDestinationValidator.validateDestination("https://api.anthropic.com:443/", HOSTED_POLICY).origin).toBe("https://api.anthropic.com");
  });

  it("requires non-default ports to be configured explicitly", () => {
    expectInvalid(() => ProviderDestinationValidator.validateDestination("https://api.openai.com:8443/v1", HOSTED_POLICY), "https://api.openai.com:8443/v1");

    const portPolicy: ProviderDestinationPolicy = {
      allowedOrigins: ["https://llm.internal:8443"],
      allowLocalInference: true,
    };

    expect(ProviderDestinationValidator.validateDestination("https://llm.internal:8443/v1", portPolicy).origin).toBe("https://llm.internal:8443");
  });

  it("rejects origins outside the configured policy", () => {
    expectInvalid(() => ProviderDestinationValidator.validateDestination("https://evil.example.com/x", HOSTED_POLICY), "https://evil.example.com/x");
  });

  it("rejects unsupported URL schemes from SVG/document content", () => {
    for (
      const scheme of [
        "file:",
        "javascript:",
        "data:",
        "ftp:",
        "ws:",
        "wss:",
        "about:",
        "chrome:",
      ]
    ) {
      expectInvalid(() => ProviderDestinationValidator.validateDestination(`${scheme}//whatever`, HOSTED_POLICY), `${scheme}//whatever`);
      expectInvalid(() => ProviderDestinationValidator.validateDestination(`${scheme}x`, HOSTED_POLICY), `${scheme}x`);
    }

    expectInvalid(() => ProviderDestinationValidator.validateDestination("javascript:alert(1)", HOSTED_POLICY), "javascript:alert(1)");
    expectInvalid(() => ProviderDestinationValidator.validateDestination("data:text/html,<script>alert(1)</script>", HOSTED_POLICY), "data:text/html,<script>alert(1)</script>");
    expectInvalid(() => ProviderDestinationValidator.validateDestination("file:///etc/passwd", HOSTED_POLICY), "file:///etc/passwd");
  });

  it("rejects embedded credentials", () => {
    const error = expectInvalid(
      () => ProviderDestinationValidator.validateDestination("https://user:pass@api.openai.com/v1", HOSTED_POLICY),
      "https://%5BREDACTED%5D:%5BREDACTED%5D@api.openai.com/v1",
    );

    expect(error.detail).not.toContain("pass");
  });

  it("redacts credential query values in destination errors", () => {
    const error = expectInvalid(
      () => ProviderDestinationValidator.validateDestination("https://evil.example.com/v1?api_key=secret-value", HOSTED_POLICY),
      "https://evil.example.com/v1?api_key=%5BREDACTED%5D",
    );

    expect(error.message).not.toContain("secret-value");
  });

  it("rejects URLs without a host", () => {
    expectInvalid(() => ProviderDestinationValidator.validateDestination("https:///path", HOSTED_POLICY), "https:///path");
    expectInvalid(() => ProviderDestinationValidator.validateDestination("https:", HOSTED_POLICY), "https:");
  });

  it("rejects unparseable strings", () => {
    expectInvalid(() => ProviderDestinationValidator.validateDestination("not a url at all", HOSTED_POLICY), "not a url at all");
  });
});

describe("validateDestination — local inference", () => {
  it("allows localhost/loopback endpoints on any port when enabled", () => {
    const destination = ProviderDestinationValidator.validateDestination("http://localhost:11434/v1/chat", HOSTED_POLICY);
    expect(destination.isLocalInference).toBe(true);
    expect(destination.warning).toBe("insecure-local-http");

    expect(ProviderDestinationValidator.validateDestination("http://127.0.0.1:8080/", HOSTED_POLICY).isLocalInference).toBe(true);
    expect(ProviderDestinationValidator.validateDestination("http://[::1]:3000/", HOSTED_POLICY).isLocalInference).toBe(true);
  });

  it("rejects lookalike hosts that merely contain 'localhost'", () => {
    expectInvalid(() => ProviderDestinationValidator.validateDestination("http://localhost.evil.com/x", HOSTED_POLICY), "http://localhost.evil.com/x");
    expectInvalid(() => ProviderDestinationValidator.validateDestination("http://127.0.0.1.evil.com/x", HOSTED_POLICY), "http://127.0.0.1.evil.com/x");
  });

  it("rejects local endpoints when the policy disables them", () => {
    expectInvalid(() => ProviderDestinationValidator.validateDestination("http://localhost:11434/", NO_LOCAL_POLICY), "http://localhost:11434/");
  });

  it("rejects cleartext remote provider endpoints", () => {
    expectInvalid(() => ProviderDestinationValidator.validateDestination("http://api.openai.com/v1", HOSTED_POLICY), "http://api.openai.com/v1");
  });
});

describe("redirect policy", () => {
  it("allows a redirect to another policy-approved origin", () => {
    const from = ProviderDestinationValidator.validateDestination("https://api.openai.com/v1", HOSTED_POLICY);
    const redirected = ProviderDestinationValidator.assertRedirectAllowed(from, "https://api.anthropic.com/v1", HOSTED_POLICY);
    expect(redirected.origin).toBe("https://api.anthropic.com");
  });

  it("rejects a redirect to an unapproved host", () => {
    const from = ProviderDestinationValidator.validateDestination("https://api.openai.com/v1", HOSTED_POLICY);
    const error = expectInvalid(() => ProviderDestinationValidator.assertRedirectAllowed(from, "https://evil.example.com/steal", HOSTED_POLICY), "https://evil.example.com/steal");
    expect(error.message).toContain("Redirect from 'https://api.openai.com'");
  });

  it("rejects a redirect to a non-http scheme", () => {
    const from = ProviderDestinationValidator.validateDestination("https://api.openai.com/v1", HOSTED_POLICY);
    expectInvalid(() => ProviderDestinationValidator.assertRedirectAllowed(from, "file:///etc/passwd", HOSTED_POLICY), "file:///etc/passwd");
  });
});
