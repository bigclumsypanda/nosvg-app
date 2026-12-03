import type { EditorSidePanelContent } from "../Types/EditorSidePanelContent";

export interface EditorPanelPlan
{
  readonly layers: EditorSidePanelContent;
  readonly inspector: EditorSidePanelContent;
  readonly chat: boolean;
  readonly rail: boolean;
}
