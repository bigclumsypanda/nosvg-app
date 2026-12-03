import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { FrameId } from "@/Domain/Project/Types/FrameId";

const NO_LAYERS: readonly string[] = [];

type FrameLayerSelectionState = {
  readonly frameId: FrameId | null;
  readonly ids: readonly string[];
};

export function useFrameLayerSelection(input: { readonly activeFrameId: FrameId | null; readonly selectFrame: (frameId: FrameId) => void })
{
  const { activeFrameId, selectFrame } = input;
  const requestedFrameRef = useRef<FrameId | null>(activeFrameId);
  const [state, setState] = useState<FrameLayerSelectionState>({ frameId: activeFrameId, ids: NO_LAYERS });

  useEffect(() => {
    requestedFrameRef.current = activeFrameId;
  }, [activeFrameId]);

  const selectFrameForLayers = useCallback((frameId: FrameId): void => {
    requestedFrameRef.current = frameId;
    selectFrame(frameId);
  }, [selectFrame]);

  const setSelectedLayerIds = useCallback((ids: readonly string[]): void => {
    setState({ frameId: requestedFrameRef.current, ids });
  }, []);

  const selectedLayerIds = state.frameId === activeFrameId ? state.ids : NO_LAYERS;

  return useMemo(() => ({ selectedLayerIds, setSelectedLayerIds, selectFrame: selectFrameForLayers }), [selectFrameForLayers, selectedLayerIds, setSelectedLayerIds]);
}
