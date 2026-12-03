import type { ArchivedChatsPanelProps } from "@/Views/Containers/Chat/ArchivedChatsPanel";
import type { InspectorPanelProps } from "@/Views/Containers/Editor/InspectorPanel";
import type { EditorRightPanel } from "@/Views/Models/Editor/Layout/Types/EditorRightPanel";

export interface EditorInspectorSurfaceProps
{
  readonly panel: EditorRightPanel;
  readonly inspector: InspectorPanelProps;
  readonly archivedChats: ArchivedChatsPanelProps;
}
