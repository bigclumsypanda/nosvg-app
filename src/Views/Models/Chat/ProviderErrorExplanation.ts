import type { ProviderErrorDiagnostic } from "@/Application/Security/Interfaces/ProviderErrorDiagnostic";

export class ProviderErrorExplanation
{
  static keyFor(error: Pick<ProviderErrorDiagnostic, "category" | "code">): string
  {
    const category = error.category;

    if (category !== undefined) {
      return `chat.errors.${category}`;
    }

    switch (error.code) {
      case "authentication":
        return "chat.errors.authentication";
      case "authorization":
        return "chat.errors.authorization";
      case "rate_limit":
      case "quota":
        return "chat.errors.rate_limit";
      case "model_not_found":
      case "unknown_model":
        return "chat.errors.unknown_model";
      case "unsupported_feature":
      case "unsupported_capability":
        return "chat.errors.unsupported_capability";
      case "invalid_request":
      case "invalid_base_url":
        return "chat.errors.invalid_request";
      case "context_limit":
        return "chat.errors.context_limit";
      case "output_limit":
        return "chat.errors.output_limit";
      case "timeout":
        return "chat.errors.timeout";
      case "network":
      case "connectivity":
        return "chat.errors.connectivity";
      case "tls":
        return "chat.errors.tls";
      case "stream_interrupted":
        return "chat.errors.stream_interrupted";
      case "malformed_response":
      case "malformed":
      case "tool_protocol":
        return "chat.errors.malformed";
      case "server_error":
      case "provider_5xx":
        return "chat.errors.server_error";
      case "cancelled":
      case "cancellation":
        return "chat.errors.cancellation";
      case "local_offline":
        return "chat.errors.local_offline";
      case "unsupported_endpoint":
      case "unknown":
        return "chat.errors.unknown";
    }
  }
}
