import type { ReactNode } from "react";

export interface InspectorPropertyRowProps
{
  readonly label: string;
  readonly htmlFor?: string;
  readonly icon?: ReactNode;
  readonly children: ReactNode;
  readonly testId?: string;
}
