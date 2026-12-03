import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";
import type { EditorRightPanel } from "@/Views/Models/Editor/Layout/Types/EditorRightPanel";
import type { EditorWorkspaceView } from "@/Views/Models/Editor/Layout/Types/EditorWorkspaceView";

export interface EditorWorkspaceNavigationInput
{
  readonly selectPack: (packId: PackId) => void;
  readonly selectFrame: (frameId: FrameId) => void;
  readonly setSelectedLayerIds: (ids: readonly string[]) => void;
}

export interface EditorWorkspaceNavigation
{
  readonly view: EditorWorkspaceView;
  readonly rightPanel: EditorRightPanel;
  readonly showView: (view: EditorWorkspaceView) => void;
  readonly showCanvas: () => void;
  readonly showInspector: () => void;
  readonly openProjectSettings: () => void;
  readonly openAgentSettings: () => void;
  readonly openArchivedChats: () => void;
  readonly openMcpSettings: () => void;
  readonly selectPack: (packId: PackId) => void;
  readonly selectFrame: (frameId: FrameId) => void;
  readonly setSelectedLayerIds: (ids: readonly string[]) => void;
}
