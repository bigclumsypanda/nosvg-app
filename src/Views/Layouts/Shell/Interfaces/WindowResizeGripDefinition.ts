import type { WindowResizeDirection } from "@/Application/Ports/Interfaces/WindowResizeDirection";

export interface WindowResizeGripDefinition
{
  readonly direction: WindowResizeDirection;
  readonly className: string;
}
