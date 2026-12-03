import type { ProviderErrorCategory } from "../Types/ProviderErrorCategory";
import type { ProviderErrorCode } from "../Types/ProviderErrorCode";
import type { ProviderSuggestedAction } from "../Types/ProviderSuggestedAction";

export const PROVIDER_ERROR_CATEGORY_MAP: Readonly<Record<ProviderErrorCode, ProviderErrorCategory>> = {
  authentication: "authentication",
  authorization: "authorization",
  rate_limit: "rate_limit",
  quota: "rate_limit",
  model_not_found: "unknown_model",
  unknown_model: "unknown_model",
  unsupported_endpoint: "unknown",
  unsupported_feature: "unsupported_capability",
  unsupported_capability: "unsupported_capability",
  invalid_request: "invalid_request",
  invalid_base_url: "invalid_request",
  timeout: "timeout",
  network: "connectivity",
  connectivity: "connectivity",
  tls: "tls",
  stream_interrupted: "stream_interrupted",
  malformed_response: "malformed",
  malformed: "malformed",
  context_limit: "context_limit",
  output_limit: "output_limit",
  server_error: "server_error",
  provider_5xx: "server_error",
  tool_protocol: "malformed",
  cancelled: "cancellation",
  cancellation: "cancellation",
  local_offline: "local_offline",
  unknown: "unknown",
};

export const PROVIDER_SUGGESTED_ACTION_MAP: Readonly<Record<ProviderErrorCategory, ProviderSuggestedAction>> = {
  authentication: "refresh-credentials",
  authorization: "check-access",
  rate_limit: "retry",
  unknown_model: "choose-model",
  unsupported_capability: "check-capability",
  invalid_request: "none",
  context_limit: "narrow-context",
  output_limit: "start-fresh-chat",
  timeout: "retry",
  connectivity: "retry",
  tls: "retry",
  stream_interrupted: "retry",
  malformed: "none",
  server_error: "retry",
  cancellation: "user-retry",
  local_offline: "retry",
  unknown: "none",
};

export const RETRYABLE_ERROR_CATEGORIES: ReadonlySet<ProviderErrorCategory> = new Set([
  "rate_limit",
  "timeout",
  "connectivity",
  "tls",
  "stream_interrupted",
  "server_error",
  "local_offline",
]);
