import type { PiLocalBackend } from "@/Application/Providers/Pi/Types/PiLocalBackend";

export interface PiLocalBackendDetection
{
  readonly backend: PiLocalBackend | null;
  readonly contextWindow: number | null;
}
