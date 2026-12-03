import type { WindowControlsPort } from "@/Application/Ports/Interfaces/WindowControlsPort";

export interface ScreenTransitionInput
{
  readonly bridge: WindowControlsPort;
  readonly platform: string;
  readonly projectWindowActive: boolean;
  readonly contentReady: boolean;
  readonly expectsEditor: boolean;
}
