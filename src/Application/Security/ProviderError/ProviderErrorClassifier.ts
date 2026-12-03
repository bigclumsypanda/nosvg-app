import { SecurityError } from "@/Application/Errors/SecurityError";

import type { ProviderErrorCode } from "../Types/ProviderErrorCode";
import type { ProviderTransportErrorCode } from "../Types/ProviderTransportErrorCode";
import { ProviderErrorDiagnostics } from "./ProviderErrorDiagnostics";
import { ProviderOperationError } from "./ProviderOperationError";
import { ProviderTransportError } from "./ProviderTransportError";

export class ProviderErrorClassifier
{
  static classify(error: unknown, status: number | undefined, body: unknown, explicitCode: ProviderErrorCode | undefined, operation: string | undefined, localEndpoint: boolean): ProviderErrorCode
  {
    if (explicitCode !== undefined) {
      return explicitCode;
    }

    if (error instanceof SecurityError && error.code === "destination.invalid") {
      return "invalid_base_url";
    }

    if (error instanceof ProviderTransportError) {
      const code = ProviderErrorClassifier.classifyTransportCode(error.transportCode);

      return localEndpoint && (code === "network" || code === "tls") ? "local_offline" : code;
    }

    if (error instanceof ProviderOperationError) {
      return error.diagnostic.code;
    }

    const record = ProviderErrorDiagnostics.asRecord(error);
    const message = `${error instanceof Error ? error.message : ""} ${ProviderErrorClassifier.bodyText(body)}`.toLowerCase();

    if (message.includes("abort") || message.includes("cancel")) {
      return "cancelled";
    }

    if ((operation === "test-connection" || operation === "list-models") && status === 404) {
      return "unsupported_endpoint";
    }

    if (
      message.includes("timeout")
      || message.includes("timed out")
      || record?.["code"] === "ETIMEDOUT"
      || record?.["code"] === "ECONNABORTED"
    ) {
      return "timeout";
    }

    if (
      message.includes("certificate")
      || message.includes("tls")
      || message.includes("ssl")
      || record?.["code"] === "CERT_HAS_EXPIRED"
      || record?.["code"] === "UNABLE_TO_VERIFY_LEAF_SIGNATURE"
    ) {
      return "tls";
    }

    if (status === 401) {
      return "authentication";
    }

    if (status === 403) {
      return message.includes("quota") || message.includes("billing") ? "rate_limit" : "authorization";
    }

    if (status !== undefined && status >= 500 && status <= 599) {
      return "server_error";
    }

    if (
      message.includes("malformed")
      || message.includes("invalid json")
      || message.includes("empty response")
    ) {
      return "malformed_response";
    }

    if (
      message.includes("tool protocol")
      || message.includes("tool call")
      || message.includes("malformed tool")
      || message.includes("invalid tool")
    ) {
      return "tool_protocol";
    }

    if (
      message.includes("stream interrupted")
      || message.includes("stream was interrupted")
      || message.includes("premature close")
      || message.includes("incomplete stream")
    ) {
      return "stream_interrupted";
    }

    if (
      status === 404
      || message.includes("model not found")
      || message.includes("model_not_found")
      || message.includes("unknown model")
      || message.includes("does not exist")
    ) {
      return "model_not_found";
    }

    if (status === 408) {
      return "timeout";
    }

    if (status === 429 || message.includes("rate limit") || message.includes("quota")) {
      return message.includes("quota") ? "quota" : "rate_limit";
    }

    if (
      status === 413
      || message.includes("context length")
      || message.includes("context window")
      || message.includes("too many input tokens")
      || message.includes("prompt is too long")
    ) {
      return "context_limit";
    }

    if (
      message.includes("max output")
      || message.includes("maximum output")
      || message.includes("max_tokens")
      || message.includes("output token")
      || message.includes("completion token")
    ) {
      return "output_limit";
    }

    if (
      message.includes("tool")
      || message.includes("function calling")
      || message.includes("image input")
      || message.includes("vision")
      || message.includes("capability")
      || status === 501
      || message.includes("unsupported")
      || message.includes("not implemented")
    ) {
      return "unsupported_capability";
    }

    if (status === 400 || status === 422) {
      return "invalid_request";
    }

    if (localEndpoint && status === undefined) {
      return "local_offline";
    }

    if (status === undefined && error instanceof Error) {
      return "network";
    }

    if (status !== undefined && (status < 200 || status >= 300)) {
      return message.includes("tool") ? "tool_protocol" : "unknown";
    }

    return "malformed_response";
  }

  private static classifyTransportCode(code: ProviderTransportErrorCode): ProviderErrorCode
  {
    switch (code) {
      case "redirect":
      case "network":
        return "network";
      case "stream_interrupted":
        return "stream_interrupted";
      case "tls":
        return "tls";
      case "timeout":
      case "cancelled":
        return code;
    }
  }

  private static bodyText(body: unknown): string
  {
    if (typeof body === "string") {
      return body.toLowerCase();
    }

    try {
      return JSON.stringify(body).toLowerCase();
    } catch {
      return "";
    }
  }
}
