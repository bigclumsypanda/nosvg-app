import type { ProviderErrorCategory } from "../Types/ProviderErrorCategory";
import type { ProviderErrorCode } from "../Types/ProviderErrorCode";
import type { ProviderErrorStage } from "../Types/ProviderErrorStage";
import type { ProviderSuggestedAction } from "../Types/ProviderSuggestedAction";

export interface ProviderErrorDiagnostic
{
  readonly message: string;
  readonly status?: number;
  readonly requestHeaders: Readonly<Record<string, string>>;
  readonly responseHeaders?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly code: ProviderErrorCode;
  readonly category?: ProviderErrorCategory;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
  readonly retryCount?: number;
  readonly durationMs?: number;
  readonly stage?: ProviderErrorStage;
  readonly profileId?: string;
  readonly modelId?: string;
  readonly suggestedAction?: ProviderSuggestedAction;
  readonly providerKind?: string;
  readonly operation?: string;
  readonly requestId?: string;
  readonly capability?: "tool-calling" | "image-input";
}
