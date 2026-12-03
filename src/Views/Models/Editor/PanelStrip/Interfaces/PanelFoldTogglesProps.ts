import type { PanelFoldsPreference } from "@/Application/Preferences/Interfaces/PanelFoldsPreference";

import type { EditorFoldablePanel } from "../../Layout/Types/EditorFoldablePanel";

export interface PanelFoldTogglesProps
{
  readonly folds: PanelFoldsPreference;
  readonly disabled?: boolean;
  readonly onFoldedChange: (panel: EditorFoldablePanel, folded: boolean) => void;
}
