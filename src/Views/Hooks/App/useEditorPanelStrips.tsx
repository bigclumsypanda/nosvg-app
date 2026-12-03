import type { ReactNode } from "react";

import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { ChatStripSummary } from "@/Views/Components/Editor/PanelStrip/ChatStripSummary";
import { InspectorStripSummary } from "@/Views/Components/Editor/PanelStrip/InspectorStripSummary";
import { LayersStripSummary } from "@/Views/Components/Editor/PanelStrip/LayersStripSummary";
import type { PackWorkspaceState } from "@/Views/Hooks/Editor/usePackWorkspace";
import type { EditorFoldablePanel } from "@/Views/Models/Editor/Layout/Types/EditorFoldablePanel";

export function useEditorPanelStrips(input: {
  readonly workspace: PackWorkspaceState;
  readonly selectedLayerIds: readonly string[];
  readonly agentRunning: boolean;
  readonly selectFrame: (frameId: FrameId) => void;
}): Readonly<Record<EditorFoldablePanel, ReactNode>>
{
  const { workspace, selectedLayerIds, agentRunning, selectFrame } = input;

  return {
    layers: (
      <LayersStripSummary
        activeFrameId={workspace.selection.activeFrameId}
        frames={workspace.orderedFrames}
        selectedCount={selectedLayerIds.length}
        onSelectFrame={selectFrame}
      />
    ),
    inspector: <InspectorStripSummary frame={workspace.activeFrame} selectedCount={selectedLayerIds.length} />,
    chat: <ChatStripSummary agentWorking={agentRunning} packName={workspace.activePack?.name ?? null} />,
  };
}
