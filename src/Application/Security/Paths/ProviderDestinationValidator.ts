import { SecurityError } from "@/Application/Errors/SecurityError";

import type { ProviderDestination } from "../Interfaces/ProviderDestination";
import type { ProviderDestinationPolicy } from "../Interfaces/ProviderDestinationPolicy";
import { StringRedactor } from "../Redaction/StringRedactor";
import { ProviderUrlInspector } from "./ProviderUrlInspector";

// Document/SVG content must never select a network host; redirect targets must re-validate against this policy.
export class ProviderDestinationValidator
{
  static isLoopbackProviderHost(host: string): boolean
  {
    return ProviderUrlInspector.isLoopbackHost(host);
  }

  static normalizeProviderOrigin(rawUrl: string): string
  {
    let parsed: URL;

    try {
      parsed = new URL(rawUrl);
    } catch {
      throw ProviderUrlInspector.destinationError(rawUrl, "not a parseable URL");
    }

    const scheme = parsed.protocol.slice(0, -1);

    if (scheme !== "http" && scheme !== "https") {
      throw ProviderUrlInspector.destinationError(rawUrl, "unsupported scheme — only http/https are allowed");
    }

    if (parsed.hostname === "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "URL has no host");
    }

    if (parsed.username !== "" || parsed.password !== "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "embedded credentials are not allowed");
    }

    if (parsed.hash !== "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "URL fragments are not allowed");
    }

    const credentialQuery = ProviderUrlInspector.containsCredentialQuery(parsed);

    if (credentialQuery !== null) {
      throw ProviderUrlInspector.destinationError(rawUrl, `credential-like query parameter '${credentialQuery}' is not allowed`);
    }

    return ProviderUrlInspector.normalizedOrigin(parsed);
  }

  static validateDestination(rawUrl: string, policy: ProviderDestinationPolicy): ProviderDestination
  {
    let parsed: URL;

    try {
      parsed = new URL(rawUrl);
    } catch {
      throw ProviderUrlInspector.destinationError(rawUrl, "not a parseable URL");
    }

    const scheme = parsed.protocol.slice(0, -1);

    if (scheme !== "http" && scheme !== "https") {
      throw ProviderUrlInspector.destinationError(rawUrl, `unsupported scheme '${scheme}:' — only http/https are allowed`);
    }

    if (parsed.username !== "" || parsed.password !== "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "embedded credentials (user:pass@host) are not allowed");
    }

    if (parsed.hash !== "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "URL fragments are not allowed in provider requests");
    }

    const credentialQuery = ProviderUrlInspector.containsCredentialQuery(parsed);

    if (credentialQuery !== null) {
      throw ProviderUrlInspector.destinationError(rawUrl, `credential-like query parameter '${credentialQuery}' is not allowed`);
    }

    const host = parsed.hostname;

    if (host === "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "URL has no host");
    }

    if (ProviderDestinationValidator.isLoopbackProviderHost(host)) {
      if (!policy.allowLocalInference) {
        throw ProviderUrlInspector.destinationError(rawUrl, "local inference endpoints are disabled by policy");
      }

      return {
        url: parsed.href,
        origin: ProviderUrlInspector.normalizedOrigin(parsed),
        scheme,
        host,
        isLocalInference: true,
        ...(scheme === "http" ? { warning: "insecure-local-http" as const } : {}),
      };
    }

    if (scheme === "http") {
      throw ProviderUrlInspector.destinationError(rawUrl, "non-local HTTP endpoints are not allowed; use HTTPS");
    }

    const origin = ProviderUrlInspector.normalizedOrigin(parsed);

    if (!policy.allowedOrigins.includes(origin)) {
      throw ProviderUrlInspector.destinationError(rawUrl, `origin '${origin}' is not in the configured provider policy`);
    }

    return { url: parsed.href, origin, scheme, host, isLocalInference: false };
  }

  static assertRedirectAllowed(from: ProviderDestination, redirectTarget: string, policy: ProviderDestinationPolicy): ProviderDestination
  {
    let resolvedTarget: string;

    try {
      resolvedTarget = new URL(redirectTarget, from.url).href;
    } catch {
      throw ProviderUrlInspector.destinationError(redirectTarget, "redirect target is not a parseable URL");
    }

    try {
      return ProviderDestinationValidator.validateDestination(resolvedTarget, policy);
    } catch (error) {
      if (error instanceof SecurityError) {
        throw SecurityError.invalidDestination(StringRedactor.redactString(`Redirect from '${from.origin}' rejected: ${error.message}`), ProviderUrlInspector.redactProviderUrl(redirectTarget));
      }

      throw error;
    }
  }
}
