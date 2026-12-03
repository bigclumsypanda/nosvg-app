import { useEffect, useState } from "react";

import type { WindowControlsPort } from "@/Application/Ports/Interfaces/WindowControlsPort";
import { SCREEN_TRANSITION_CONFIG } from "@/Views/Layouts/Shell/Config/ScreenTransitionConfig";
import { WindowSizeSettler } from "@/Views/Lib/Window/WindowSizeSettler";

export function useWindowLayout(bridge: WindowControlsPort, projectWindowActive: boolean, platform: string): boolean
{
  const [settledFor, setSettledFor] = useState<true | null>(null);

  useEffect(() => {
    if (!projectWindowActive) {
      setSettledFor(null);

      return;
    }

    let active = true;

    void (async () => {
      if (platform === "macos") {
        await bridge.setWindowFullscreen(true);

        return;
      }

      await bridge.setWindowMaximized(true);
    })().catch((error: unknown) => {
      console.warn("[nosvg] failed to apply window layout", error);
    }).then(() => WindowSizeSettler.untilStable({ quietMs: SCREEN_TRANSITION_CONFIG.settleQuietMs, timeoutMs: SCREEN_TRANSITION_CONFIG.settleTimeoutMs })).then(() => {
      if (active) {
        setSettledFor(true);
      }
    });

    return () => {
      active = false;
    };
  }, [bridge, projectWindowActive, platform]);

  return !projectWindowActive || settledFor === true;
}
