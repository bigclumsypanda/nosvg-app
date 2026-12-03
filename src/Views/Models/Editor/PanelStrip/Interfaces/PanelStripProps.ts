import type { ReactNode } from "react";

import type { EditorPanelEdge } from "../../Layout/Types/EditorPanelEdge";

export interface PanelStripProps
{
  readonly edge: EditorPanelEdge;
  readonly label: string;
  readonly children: ReactNode;
  readonly className?: string;
}
