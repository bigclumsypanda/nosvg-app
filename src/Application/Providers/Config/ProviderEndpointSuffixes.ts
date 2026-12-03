import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

export const PROVIDER_ENDPOINT_SUFFIXES: Readonly<Partial<Record<ProviderKind, readonly string[]>>> = {
  anthropic: ["/v1/messages", "/v1/models", "/messages", "/v1"],
  openai: ["/chat/completions", "/responses", "/models"],
  "openai-compatible": ["/chat/completions", "/responses", "/models"],
  local: ["/chat/completions", "/responses", "/models"],
};
