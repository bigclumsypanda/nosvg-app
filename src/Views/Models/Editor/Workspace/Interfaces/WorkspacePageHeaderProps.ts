import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface WorkspacePageHeaderProps
{
  readonly title: string;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly actions?: ReactNode;
}
