import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";

export const DEFAULT_METADATA: AppMetadata = {
  name: "NoSVG",
  version: "0.5.0",
  tauriVersion: "2.0.0",
  platform: "linux",
  arch: "x86_64",
};

export const DEFAULT_HEALTH: AppHealth = {
  ok: true,
  checks: [{ id: "app-data-dir", ok: true }],
};
