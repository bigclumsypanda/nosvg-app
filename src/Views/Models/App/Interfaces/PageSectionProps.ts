import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface PageSectionProps
{
  readonly title: string;
  readonly description?: ReactNode;
  readonly icon?: LucideIcon;
  readonly actions?: ReactNode;
  readonly children?: ReactNode;
  readonly testId?: string;
  readonly className?: string;
}
