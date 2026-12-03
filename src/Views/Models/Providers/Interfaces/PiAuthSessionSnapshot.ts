import type { PiAuthEvent } from "@/Application/Providers/Pi/Types/PiAuthEvent";
import type { PiAuthOutcome } from "@/Application/Providers/Pi/Types/PiAuthOutcome";
import type { PiAuthPrompt } from "@/Application/Providers/Pi/Types/PiAuthPrompt";

export interface PiAuthSessionSnapshot
{
  readonly status: "idle" | "running" | PiAuthOutcome["status"];
  readonly events: readonly PiAuthEvent[];
  readonly prompt: PiAuthPrompt | null;
  readonly outcome: PiAuthOutcome | null;
}
