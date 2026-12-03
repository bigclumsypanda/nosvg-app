import type { LucideIcon } from "lucide-react";

export interface AboutActionButtonProps
{
  readonly icon: LucideIcon;
  readonly title: string;
  readonly description: string;
  readonly external?: boolean;
  readonly testId: string;
  readonly onClick: () => void;
}
