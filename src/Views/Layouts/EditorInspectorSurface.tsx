import { ArchivedChatsPanel } from "@/Views/Containers/Chat/ArchivedChatsPanel";
import { InspectorPanel } from "@/Views/Containers/Editor/InspectorPanel";

import type { EditorInspectorSurfaceProps } from "./Shell/Interfaces/EditorInspectorSurfaceProps";

export function EditorInspectorSurface({ panel, inspector, archivedChats }: EditorInspectorSurfaceProps)
{
  return (
    <div key={panel} className="min-h-full min-w-0 animate-in duration-200 fade-in-0" data-right-panel-mode={panel}>
      {panel === "archived" ? <ArchivedChatsPanel {...archivedChats} /> : <InspectorPanel {...inspector} />}
    </div>
  );
}
