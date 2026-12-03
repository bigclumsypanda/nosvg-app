import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";

export const DIAGNOSTICS_SCHEMA = "nosvg/diagnostics" as const;

export const DIAGNOSTICS_VERSION = 1 as const;

export const DIAGNOSTICS_PROVIDER_MODEL_LIMIT = 64;

export const UNKNOWN_APP_METADATA: AppMetadata = {
  name: "NoSVG",
  version: "unknown",
  tauriVersion: "unknown",
  platform: "unknown",
  arch: "unknown",
};

export const UNKNOWN_APP_HEALTH: AppHealth = { ok: false, checks: [] };

export const DIAGNOSTICS_REDACTION = {
  credentials: "redacted",
  prompts: "redacted",
  references: "redacted",
} as const;
