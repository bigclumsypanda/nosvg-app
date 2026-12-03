import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

export interface AboutSupportSectionProps
{
  readonly bridge: Pick<NativeBridge, "openExternalUrl">;
}
