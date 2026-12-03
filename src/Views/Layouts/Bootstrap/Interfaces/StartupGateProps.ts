import type { ReactNode } from "react";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

export interface StartupGateProps
{
  bridge: NativeBridge;
  children: ReactNode;
}
