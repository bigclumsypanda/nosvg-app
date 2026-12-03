import { useCallback, useMemo, useState } from "react";

import type { EditorRightPanel } from "@/Views/Models/Editor/Layout/Types/EditorRightPanel";
import type { EditorWorkspaceView } from "@/Views/Models/Editor/Layout/Types/EditorWorkspaceView";

import type { EditorWorkspaceNavigation, EditorWorkspaceNavigationInput } from "./Interfaces/EditorWorkspaceNavigation";

export function useEditorWorkspaceNavigation(input: EditorWorkspaceNavigationInput): EditorWorkspaceNavigation
{
  const { selectPack: applyPackSelection, selectFrame: applyFrameSelection, setSelectedLayerIds: applyLayerSelection } = input;
  const [view, setView] = useState<EditorWorkspaceView>("canvas");
  const [rightPanel, setRightPanel] = useState<EditorRightPanel>("inspector");

  const showView = useCallback((next: EditorWorkspaceView): void => setView(next), []);
  const showInspector = useCallback((): void => setRightPanel("inspector"), []);
  const openProjectSettings = useCallback((): void => setView("project"), []);
  const openArchivedChats = useCallback((): void => setRightPanel("archived"), []);

  const showCanvas = useCallback((): void => {
    setView("canvas");
    setRightPanel("inspector");
  }, []);

  const openAgentSettings = useCallback((): void => setView("providers"), []);
  const openMcpSettings = useCallback((): void => setView("mcp"), []);

  const selectPack = useCallback<EditorWorkspaceNavigation["selectPack"]>((packId) => {
    showCanvas();
    applyPackSelection(packId);
  }, [applyPackSelection, showCanvas]);

  const selectFrame = useCallback<EditorWorkspaceNavigation["selectFrame"]>((frameId) => {
    showCanvas();
    applyFrameSelection(frameId);
  }, [applyFrameSelection, showCanvas]);

  const setSelectedLayerIds = useCallback<EditorWorkspaceNavigation["setSelectedLayerIds"]>((ids) => {
    if (ids.length > 0) {
      showCanvas();
    }

    applyLayerSelection(ids);
  }, [applyLayerSelection, showCanvas]);

  return useMemo(() => ({
    view,
    rightPanel,
    showView,
    showCanvas,
    showInspector,
    openProjectSettings,
    openAgentSettings,
    openArchivedChats,
    openMcpSettings,
    selectPack,
    selectFrame,
    setSelectedLayerIds,
  }), [
    view,
    rightPanel,
    showView,
    showCanvas,
    showInspector,
    openProjectSettings,
    openAgentSettings,
    openArchivedChats,
    openMcpSettings,
    selectPack,
    selectFrame,
    setSelectedLayerIds,
  ]);
}
