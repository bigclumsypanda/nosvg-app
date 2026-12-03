import type { PiModelRuntime } from "@/Application/Agents/Pi/Interfaces/PiModelRuntime";
import type { PiAuthPort } from "./PiAuthPort";
import type { PiProviderRegistry } from "./PiProviderRegistry";

export interface PiAppRuntime
{
  readonly modelRuntime: PiModelRuntime;
  readonly providerRegistry: PiProviderRegistry;
  readonly authPort: PiAuthPort;
}
