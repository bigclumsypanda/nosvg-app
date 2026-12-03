import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

export interface WindowResizeGripsProps
{
  readonly bridge: NativeBridge;
  readonly platform: string;
}
