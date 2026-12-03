import type { ProviderKind } from "@/Application/Ports/Types/ProviderKind";

export const LOCAL_INFERENCE_HOSTS: ReadonlySet<string> = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "[::1]",
]);

export const CREDENTIAL_QUERY_PARAMETER_PATTERN = /(?:^|[-_])(?:api[-_]?key|key|access[-_]?token|auth(?:orization)?|bearer|credential|password|secret|token)(?:$|[-_])/iu;

export const HOSTED_PROVIDER_ORIGINS: Readonly<Partial<Record<ProviderKind, string>>> = {
  openai: "https://api.openai.com",
  anthropic: "https://api.anthropic.com",
  google: "https://generativelanguage.googleapis.com",
};
