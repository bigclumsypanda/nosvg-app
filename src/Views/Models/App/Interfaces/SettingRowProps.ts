import type { ReactNode } from "react";

export interface SettingRowProps
{
  readonly label: ReactNode;
  readonly labelId?: string;
  readonly description?: ReactNode;
  readonly children?: ReactNode;
  readonly extra?: ReactNode;
  readonly muted?: boolean;
  readonly testId?: string;
}
