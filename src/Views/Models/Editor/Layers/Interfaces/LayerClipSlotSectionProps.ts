import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";

export interface LayerClipSlotSectionProps
{
  readonly session: EditorSession;
  readonly layerId: string;
  readonly childCount: number;
}
