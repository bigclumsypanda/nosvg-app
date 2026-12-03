import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface AgentInquiryFrameProps
{
  readonly icon: LucideIcon;
  readonly title: string;
  readonly testId: string;
  readonly children: ReactNode;
}
