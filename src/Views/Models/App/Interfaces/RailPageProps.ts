import type { ReactNode } from "react";

export interface RailPageProps
{
  readonly value: string;
  readonly children: ReactNode;
  readonly className?: string;
  readonly keepMounted?: boolean;
}
