import type { ReactNode } from "react";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

export interface WindowTitleBarProps
{
  readonly ariaLabel?: string;
  readonly bridge: NativeBridge;
  readonly canMaximize?: boolean;
  readonly centerContent?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
  readonly contentClassName?: string;
  readonly platform: string;
  readonly testId?: string;
}
