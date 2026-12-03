import { Copy, Maximize2, Minimize2, Minus, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { MAC_TRAFFIC_LIGHT_COLORS, type MacTrafficLightKind } from "@/Views/Layouts/Shell/Config/MacTrafficLightsConfig";
import { cn } from "@/Views/Lib/Cn/cn";

import type { WindowTitleBarProps } from "./Shell/Interfaces/WindowTitleBarProps";

function MacTrafficLightDot({ active, disabled = false, glyph, kind, label, onActivate }: {
  readonly active: boolean;
  readonly disabled?: boolean;
  readonly glyph: ReactNode;
  readonly kind: MacTrafficLightKind;
  readonly label: string;
  readonly onActivate: () => void;
})
{
  return (
    <button
      aria-label={label}
      className="flex size-3 cursor-pointer items-center justify-center rounded-full border border-black/10 text-black/60 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-default"
      data-kind={kind}
      disabled={disabled}
      style={{ backgroundColor: active && !disabled ? MAC_TRAFFIC_LIGHT_COLORS[kind] : MAC_TRAFFIC_LIGHT_COLORS.inactive }}
      title={label}
      type="button"
      onClick={onActivate}
    >
      {!disabled && (
        <span
          aria-hidden="true"
          className="pointer-events-none flex items-center justify-center opacity-0 transition-opacity group-hover/traffic:opacity-100 group-focus-within/traffic:opacity-100 [&_svg]:size-2"
        >
          {glyph}
        </span>
      )}
    </button>
  );
}

export function WindowTitleBar({ ariaLabel, bridge, canMaximize = true, centerContent, children, className, contentClassName, platform, testId }: WindowTitleBarProps)
{
  const { t } = useTranslation("app");
  const isMac = platform === "macos";
  const isWindows = platform === "windows";
  const [isMaximized, setIsMaximized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFocused, setIsFocused] = useState(true);
  const [actionFailed, setActionFailed] = useState(false);
  const toggleInFlight = useRef(false);

  useEffect(() => {
    let active = true;

    const stops: (() => void)[] = [];

    const track = (stop: () => void): void => {
      if (active) {
        stops.push(stop);
      } else {
        stop();
      }
    };

    void bridge.watchWindowMaximized((maximized) => {
      if (active) {
        setIsMaximized(maximized);
      }
    }).then(track).catch(() => undefined);

    void bridge.watchWindowFullscreen((fullscreen) => {
      if (active) {
        setIsFullscreen(fullscreen);
      }
    }).then(track).catch(() => undefined);

    void bridge.watchWindowFocused((focused) => {
      if (active) {
        setIsFocused(focused);
      }
    }).then(track).catch(() => undefined);

    return () => {
      active = false;

      for (const stop of stops) {
        stop();
      }
    };
  }, [bridge]);

  useEffect(() => {
    document.documentElement.classList.toggle("windowed", !isMaximized && !isFullscreen);
  }, [isMaximized, isFullscreen]);

  useEffect(() => {
    document.documentElement.dataset.platform = platform;
  }, [platform]);

  const run = (action: () => Promise<void>): void => {
    setActionFailed(false);
    void action().catch(() => setActionFailed(true));
  };

  const toggleMaximize = async (): Promise<void> => {
    if (toggleInFlight.current) {
      return;
    }

    toggleInFlight.current = true;

    try {
      await bridge.toggleMaximizeWindow();
    } finally {
      toggleInFlight.current = false;
    }
  };

  return (
    <header
      aria-label={ariaLabel}
      className={cn("relative flex h-12 shrink-0 items-stretch border-b bg-background", className)}
      data-platform={platform}
      data-testid={testId}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0"
        data-tauri-drag-region={canMaximize ? true : undefined}
        data-testid="window-drag-region"
        onMouseDown={(event) => {
          if (canMaximize || event.buttons !== 1 || event.detail !== 1) {
            return;
          }

          run(() => bridge.startDraggingWindow());
        }}
      />
      {isMac && (
        <div
          aria-label={t("window.controls")}
          className="group/traffic pointer-events-auto absolute top-1/2 left-5 z-20 flex -translate-y-1/2 items-center gap-2"
          data-focused={isFocused}
          data-testid="mac-traffic-lights"
          role="group"
        >
          <MacTrafficLightDot active={isFocused} glyph={<X aria-hidden="true" />} kind="close" label={t("window.close")} onActivate={() => run(() => bridge.closeWindow())} />
          <MacTrafficLightDot active={isFocused} glyph={<Minus aria-hidden="true" />} kind="minimize" label={t("window.minimize")} onActivate={() => run(() => bridge.minimizeWindow())} />
          <MacTrafficLightDot
            active={isFocused}
            disabled={!canMaximize}
            glyph={isFullscreen ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
            kind="zoom"
            label={isFullscreen ? t("window.exitFullscreen") : t("window.enterFullscreen")}
            onActivate={() => run(() => bridge.setWindowFullscreen(!isFullscreen))}
          />
        </div>
      )}
      {centerContent !== undefined && (
        <div
          className="pointer-events-none absolute inset-y-0 left-1/2 z-20 flex max-w-[40%] -translate-x-1/2 items-center max-lg:hidden"
          data-testid="window-title-center"
        >
          {centerContent}
        </div>
      )}
      <div
        className={cn("pointer-events-none relative z-10 flex min-w-0 flex-1 items-center [&_button]:pointer-events-auto", contentClassName)}
        data-testid="window-title-content"
        style={isMac ? { paddingLeft: "5rem" } : undefined}
      >
        {/* Must be inline: a pl-20 utility loses to callers' responsive px-* and slides content under the macOS dots. */}
        {children}
      </div>
      {!isMac && (
        <div
          aria-label={t("window.controls")}
          className={cn("pointer-events-auto relative z-20 flex shrink-0 items-center", isWindows ? "gap-0" : "gap-1.5 pr-4 pl-2")}
          role="group"
        >
          <Button
            aria-label={t("window.minimize")}
            className={cn(isWindows ? "h-full w-12 rounded-none" : "size-7 rounded-full")}
            size="icon"
            title={t("window.minimize")}
            type="button"
            variant="ghost"
            onClick={() => run(() => bridge.minimizeWindow())}
          >
            <Minus aria-hidden="true" />
          </Button>
          {canMaximize && (
            <Button
              aria-label={isMaximized ? t("window.restore") : t("window.maximize")}
              className={cn(isWindows ? "h-full w-12 rounded-none" : "size-7 rounded-full")}
              size="icon"
              title={isMaximized ? t("window.restore") : t("window.maximize")}
              type="button"
              variant="ghost"
              onClick={() => run(toggleMaximize)}
            >
              {isMaximized ? <Copy aria-hidden="true" /> : <Square aria-hidden="true" />}
            </Button>
          )}
          <Button
            aria-label={t("window.close")}
            className={cn("hover:bg-destructive hover:text-destructive-foreground", isWindows ? "h-full w-12 rounded-none" : "size-7 rounded-full")}
            size="icon"
            title={t("window.close")}
            type="button"
            variant="ghost"
            onClick={() => run(() => bridge.closeWindow())}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      )}
      {actionFailed && (
        <span aria-live="polite" className="sr-only" role="status">
          {t("window.actionFailed")}
        </span>
      )}
    </header>
  );
}
