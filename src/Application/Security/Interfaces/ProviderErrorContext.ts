import type { ProviderErrorCode } from "../Types/ProviderErrorCode";
import type { ProviderErrorStage } from "../Types/ProviderErrorStage";

export interface ProviderErrorContext
{
  readonly requestHeaders?: Readonly<Record<string, string>>;
  readonly secrets?: readonly string[];
  readonly providerKind?: string;
  readonly operation?: string;
  readonly requestId?: string;
  readonly profileId?: string;
  readonly modelId?: string;
  readonly stage?: ProviderErrorStage;
  readonly retryCount?: number;
  readonly durationMs?: number;
  readonly responseStarted?: boolean;
  readonly localEndpoint?: boolean;
  readonly nowMs?: number;
  readonly code?: ProviderErrorCode;
  readonly capability?: "tool-calling" | "image-input";
}
