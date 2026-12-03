import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

import { HOSTED_PROVIDER_ORIGINS } from "../Config/ProviderDestinationConfig";
import type { ProviderProfileUrlValidation } from "../Interfaces/ProviderProfileUrlValidation";
import { ProviderUrlInspector } from "./ProviderUrlInspector";

export class ProviderProfileUrlPolicy
{
  static assertSecretFreeProviderProfileUrl(rawUrl: string): void
  {
    let parsed: URL;

    try {
      parsed = new URL(rawUrl);
    } catch {
      throw ProviderUrlInspector.destinationError(rawUrl, "not a parseable provider URL");
    }

    const scheme = parsed.protocol.slice(0, -1);

    if (scheme !== "http" && scheme !== "https") {
      throw ProviderUrlInspector.destinationError(rawUrl, `unsupported scheme '${scheme}:' — only http/https are allowed`);
    }

    if (parsed.username !== "" || parsed.password !== "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "embedded credentials (user:pass@host) are not allowed");
    }

    if (parsed.hash !== "") {
      throw ProviderUrlInspector.destinationError(rawUrl, "URL fragments are not allowed in provider profiles");
    }

    const credentialQuery = ProviderUrlInspector.containsCredentialQuery(parsed);

    if (credentialQuery !== null) {
      throw ProviderUrlInspector.destinationError(rawUrl, `credential-like query parameter '${credentialQuery}' is not allowed`);
    }
  }

  static validateProviderProfileUrl(rawUrl: string, kind: ProviderKind): ProviderProfileUrlValidation
  {
    ProviderProfileUrlPolicy.assertSecretFreeProviderProfileUrl(rawUrl);

    let parsed: URL;

    try {
      parsed = new URL(rawUrl);
    } catch {
      throw ProviderUrlInspector.destinationError(rawUrl, "not a parseable provider URL");
    }

    const scheme = parsed.protocol.slice(0, -1) as "http" | "https";
    const isLocalInference = ProviderUrlInspector.isLoopbackHost(parsed.hostname);
    const hostedOrigin = HOSTED_PROVIDER_ORIGINS[kind];

    if (scheme === "http" && !isLocalInference) {
      throw ProviderUrlInspector.destinationError(rawUrl, "remote HTTP endpoints are not allowed; use HTTPS");
    }

    if (kind === "local" && !isLocalInference) {
      throw ProviderUrlInspector.destinationError(rawUrl, "local profiles must target localhost or a loopback address");
    }

    const origin = ProviderUrlInspector.normalizedOrigin(parsed);

    if (hostedOrigin !== undefined && origin !== hostedOrigin) {
      throw ProviderUrlInspector.destinationError(rawUrl, `${kind} profiles must use ${hostedOrigin}; use a generic compatible profile for custom hosts`);
    }

    return {
      origin,
      isLocalInference,
      ...(scheme === "http" ? { warning: "insecure-local-http" as const } : {}),
    };
  }
}
