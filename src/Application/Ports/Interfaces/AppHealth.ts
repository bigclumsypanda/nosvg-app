import type { NativeHealthCheck } from "@/Application/Ports/Interfaces/NativeHealthCheck";

export interface AppHealth
{
  readonly ok: boolean;
  readonly checks: readonly NativeHealthCheck[];
}
