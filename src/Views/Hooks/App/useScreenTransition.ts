import { useCallback, useEffect, useState } from "react";

import { SCREEN_TRANSITION_CONFIG } from "@/Views/Layouts/Shell/Config/ScreenTransitionConfig";

import type { ScreenTransition } from "./Interfaces/ScreenTransition";
import type { ScreenTransitionInput } from "./Interfaces/ScreenTransitionInput";
import { useWindowLayout } from "./useWindowLayout";

export function useScreenTransition({ bridge, platform, projectWindowActive, contentReady, expectsEditor }: ScreenTransitionInput): ScreenTransition
{
  const windowSettled = useWindowLayout(bridge, projectWindowActive, platform);
  const [editorReadyFor, setEditorReadyFor] = useState<boolean | null>(null);
  const [timedOutFor, setTimedOutFor] = useState<boolean | null>(null);

  const markEditorLayoutReady = useCallback((): void => setEditorReadyFor(projectWindowActive), [projectWindowActive]);

  const editorReady = !expectsEditor || editorReadyFor === projectWindowActive;
  const ready = timedOutFor === projectWindowActive || (windowSettled && contentReady && editorReady);

  useEffect(() => {
    const timer = window.setTimeout(() => setTimedOutFor(projectWindowActive), SCREEN_TRANSITION_CONFIG.curtainTimeoutMs);

    return () => window.clearTimeout(timer);
  }, [projectWindowActive]);

  return { curtainVisible: !ready, markEditorLayoutReady };
}
