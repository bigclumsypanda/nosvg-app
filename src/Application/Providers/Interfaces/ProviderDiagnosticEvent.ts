import type { ProviderErrorCategory } from "@/Application/Security/Types/ProviderErrorCategory";
import type { ProviderErrorStage } from "@/Application/Security/Types/ProviderErrorStage";

import type { ProviderDiagnosticEventType } from "../Types/ProviderDiagnosticEventType";

export interface ProviderDiagnosticEvent
{
  readonly type: ProviderDiagnosticEventType;
  readonly requestId: string;
  readonly providerKind: string;
  readonly profileId?: string;
  readonly modelId?: string;
  readonly operation: string;
  readonly durationMs: number;
  readonly retryCount: number;
  readonly category?: ProviderErrorCategory;
  readonly stage?: ProviderErrorStage;
  readonly toolOperationId?: string;
}
