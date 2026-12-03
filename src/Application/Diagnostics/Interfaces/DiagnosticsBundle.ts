import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { AppPreferenceValue } from "@/Application/Preferences/Interfaces/AppPreferenceValue";

import type { ProviderDiagnosticProvider } from "./ProviderDiagnosticProvider";
import type { StructuredLogEntry } from "./StructuredLogEntry";

export interface DiagnosticsBundle
{
  readonly schema: "nosvg/diagnostics";
  readonly version: 1;
  readonly generatedAt: string;
  readonly app: AppMetadata;
  readonly platform: {
    readonly userAgent: string | null;
    readonly platform: string | null;
    readonly timezone: string | null;
  };
  readonly health: {
    readonly ok: boolean;
    readonly checks: readonly { readonly id: string; readonly ok: boolean }[];
  };
  readonly settings: {
    readonly preferences: AppPreferenceValue | null;
    readonly providers: readonly ProviderDiagnosticProvider[];
  };
  readonly errors: readonly StructuredLogEntry[];
  readonly logs: readonly StructuredLogEntry[];
  readonly redaction: {
    readonly credentials: "redacted";
    readonly prompts: "redacted";
    readonly references: "redacted";
  };
}
