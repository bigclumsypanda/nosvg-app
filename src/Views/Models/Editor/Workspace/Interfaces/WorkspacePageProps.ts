import type { ReactNode } from "react";

import type { WorkspacePageHeaderProps } from "./WorkspacePageHeaderProps";

export interface WorkspacePageProps
{
  readonly testId: string;
  readonly children: ReactNode;
  readonly layout?: "column" | "sections";
  readonly header?: WorkspacePageHeaderProps;
  readonly footer?: ReactNode;
}
