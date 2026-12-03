import { useEffect, useState } from "react";

import { WINDOW_RESIZE_GRIP_DEFINITIONS } from "@/Views/Layouts/Shell/Config/WindowResizeGripsConfig";

import type { WindowResizeGripsProps } from "./Shell/Interfaces/WindowResizeGripsProps";

export function WindowResizeGrips({ bridge, platform }: WindowResizeGripsProps)
{
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let active = true;

    let unlisten: (() => void) | undefined;

    void bridge.watchWindowMaximized((next) => {
      if (active) {
        setMaximized(next);
      }
    }).then((stop) => {
      if (active) {
        unlisten = stop;
      } else {
        stop();
      }
    }).catch(() => undefined);

    return () => {
      active = false;
      unlisten?.();
    };
  }, [bridge]);

  if (platform === "macos" || maximized) {
    return null;
  }

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40" data-testid="window-resize-grips">
      {WINDOW_RESIZE_GRIP_DEFINITIONS.map((grip) => (
        <div
          key={grip.direction}
          aria-hidden="true"
          data-testid={`window-resize-grip-${grip.direction}`}
          className={`pointer-events-auto absolute ${grip.className}`}
          onMouseDown={(event) => {
            event.preventDefault();
            void bridge.startResizeDraggingWindow(grip.direction).catch(() => undefined);
          }}
        />
      ))}
    </div>
  );
}
