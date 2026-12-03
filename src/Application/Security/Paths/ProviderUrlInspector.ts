import { SecurityError } from "@/Application/Errors/SecurityError";

import { CREDENTIAL_QUERY_PARAMETER_PATTERN, LOCAL_INFERENCE_HOSTS } from "../Config/ProviderDestinationConfig";
import { StringRedactor } from "../Redaction/StringRedactor";

export class ProviderUrlInspector
{
  static destinationError(url: string, reason: string): SecurityError
  {
    return SecurityError.invalidDestination(`Provider destination rejected: ${StringRedactor.redactString(reason)}.`, ProviderUrlInspector.redactProviderUrl(url));
  }

  static redactProviderUrl(rawUrl: string): string
  {
    let parsed: URL;

    try {
      parsed = new URL(rawUrl);
    } catch {
      return StringRedactor.redactString(rawUrl);
    }

    const hasEmbeddedCredentials = parsed.username !== "" || parsed.password !== "";
    const credentialQueryKeys = [...parsed.searchParams.keys()].filter((key) => CREDENTIAL_QUERY_PARAMETER_PATTERN.test(key));

    if (!hasEmbeddedCredentials && credentialQueryKeys.length === 0) {
      return StringRedactor.redactString(rawUrl);
    }

    if (parsed.username !== "") {
      parsed.username = "[REDACTED]";
    }

    if (parsed.password !== "") {
      parsed.password = "[REDACTED]";
    }

    for (const key of credentialQueryKeys) {
      parsed.searchParams.set(key, "[REDACTED]");
    }

    return parsed.href;
  }

  private static defaultPortFor(scheme: "http" | "https"): string | null
  {
    return scheme === "http" ? "80" : "443";
  }

  static normalizedOrigin(parsed: URL): string
  {
    const scheme = parsed.protocol.slice(0, -1) as "http" | "https";
    const defaultPort = ProviderUrlInspector.defaultPortFor(scheme);
    const hasDefaultPort = parsed.port !== "" && parsed.port === defaultPort;
    const port = parsed.port !== "" && !hasDefaultPort ? `:${parsed.port}` : "";

    return `${parsed.protocol}//${parsed.hostname}${port}`;
  }

  static containsCredentialQuery(parsed: URL): string | null
  {
    for (const key of parsed.searchParams.keys()) {
      if (CREDENTIAL_QUERY_PARAMETER_PATTERN.test(key)) {
        return key;
      }
    }

    return null;
  }

  static isLoopbackHost(host: string): boolean
  {
    return LOCAL_INFERENCE_HOSTS.has(host.toLowerCase());
  }
}
