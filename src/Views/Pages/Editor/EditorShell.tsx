import { type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { BrowserFileDropReader } from "@/Application/Documents/FileDrop/BrowserFileDropReader";
import type { FileDropInput } from "@/Application/Documents/Interfaces/FileDropInput";
import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PersistenceStatus } from "@/Application/Projects/ProjectFiles/Types/PersistenceStatus";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import { PanelFoldToggles } from "@/Views/Components/Editor/PanelStrip/PanelFoldToggles";
import { PanelStrip } from "@/Views/Components/Editor/PanelStrip/PanelStrip";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/Views/Components/Ui/resizable";
import { useFrozenSize } from "@/Views/Hooks/Editor/useFrozenSize";
import { useFullViewActive } from "@/Views/Hooks/Editor/useFullViewActive";
import { useLayoutTransition } from "@/Views/Hooks/Editor/useLayoutTransition";
import { usePanelFolds } from "@/Views/Hooks/Editor/usePanelFolds";
import { cn } from "@/Views/Lib/Cn/cn";
import { FULL_VIEW_LAYOUT } from "@/Views/Models/Editor/Layout/Config/FullViewLayoutConfig";
import { PANEL_STRIP_LAYOUT } from "@/Views/Models/Editor/Layout/Config/PanelStripLayoutConfig";
import type { EditorFoldablePanel } from "@/Views/Models/Editor/Layout/Types/EditorFoldablePanel";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";
import { usePreferences } from "@/Views/Providers/Preferences/preferences-context";

import { WorkspaceRail } from "../../Containers/App/WorkspaceRail";
import { EditorToolbar } from "../../Containers/Editor/EditorToolbar";
import type { EditorCommandBus } from "../../Models/Editor/Commands/Interfaces/EditorCommandBus";
import type { DrawingModeController } from "../../Models/Editor/Drawing/Interfaces/DrawingModeController";
import { InspectorEditCoordinator } from "../../Models/Editor/Inspector/Models/InspectorEditCoordinator";
import { EDITOR_LAYOUT_DEFAULTS } from "../../Models/Editor/Layout/Config/EditorLayoutDefaults";
import { EDITOR_LAYOUT_LIMITS } from "../../Models/Editor/Layout/Config/EditorLayoutLimits";
import { EditorLayout } from "../../Models/Editor/Layout/EditorLayout";
import type { EditorLayoutState } from "../../Models/Editor/Layout/Interfaces/EditorLayoutState";
import { EditorPanelPlanner } from "../../Models/Editor/Layout/Models/EditorPanelPlanner";
import type { FullViewStore } from "../../Models/Editor/Layout/Models/FullViewStore";
import type { EditorPanelEdge } from "../../Models/Editor/Layout/Types/EditorPanelEdge";
import type { EditorSidePanelContent } from "../../Models/Editor/Layout/Types/EditorSidePanelContent";
import { EditorShortcuts } from "../../Models/Editor/Shortcuts/EditorShortcuts";
import type { EditorWorkspaceSlot } from "../../Models/Editor/Workspace/Interfaces/EditorWorkspaceSlot";

export interface EditorShellSlots
{
  readonly layers: ReactNode;
  readonly preview: ReactNode;
  readonly chat: ReactNode;
  readonly inspector: ReactNode;
  readonly drawing: ReactNode;
  readonly projectSwitcher?: ReactNode;
  readonly help?: ReactNode;
  readonly strips?: Readonly<Record<EditorFoldablePanel, ReactNode>>;
}

export interface EditorShellProps
{
  readonly bridge: NativeBridge;
  readonly session: EditorSession;
  readonly commands: EditorCommandBus;
  readonly platform: string;
  readonly activeFrameName?: string;
  readonly activePackName?: string;
  readonly slots: EditorShellSlots;
  readonly workspace: EditorWorkspaceSlot;
  readonly drawing: DrawingModeController;
  readonly fullView?: FullViewStore;
  readonly onFilesDrop?: (inputs: readonly FileDropInput[], position: Point) => void;
  readonly onChatFilesDrop?: (files: readonly File[]) => void;
  readonly persistenceStatus?: PersistenceStatus;
  readonly missingFiles?: readonly string[];
  readonly onLayoutReady?: () => void;
}

interface ObservedSize
{
  readonly width: number;
  readonly height: number;
}

function useObservedSize<T extends HTMLElement>(elementRef: RefObject<T | null>, enabled = true): ObservedSize
{
  const [size, setSize] = useState<ObservedSize>({ width: 0, height: 0 });

  useEffect(() => {
    const element = elementRef.current;

    if (element === null || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      if (entry === undefined) {
        return;
      }

      const next = {
        width: Math.round(entry.contentRect.width),
        height: Math.round(entry.contentRect.height),
      };

      setSize((current) => current.width === next.width && current.height === next.height ? current : next);
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [elementRef, enabled]);

  return size;
}

function PanelSurface({
  children,
  label,
  edge,
  hidden = false,
  animating = false,
  scrolls = true,
}: {
  readonly children: ReactNode;
  readonly label?: string;
  readonly edge: EditorPanelEdge;
  readonly hidden?: boolean;
  readonly animating?: boolean;
  readonly scrolls?: boolean;
})
{
  const surfaceRef = useRef<HTMLElement>(null);
  const frozenSize = useFrozenSize(surfaceRef, hidden || animating);
  let motion: string | undefined;

  if (animating) {
    motion = hidden ? FULL_VIEW_LAYOUT.slideOut[edge] : FULL_VIEW_LAYOUT.slideIn[edge];
  }

  return (
    <section ref={surfaceRef} aria-label={label} className={cn("flex h-full min-w-0 flex-col bg-background", motion)} inert={hidden} style={frozenSize}>
      <div className={cn("min-h-0 min-w-0 flex-1", scrolls ? "overflow-auto" : "overflow-hidden")}>{children}</div>
    </section>
  );
}

function PreviewSurface({
  ariaLabel,
  children,
}: {
  readonly ariaLabel: string;
  readonly children: ReactNode;
})
{
  const previewRef = useRef<HTMLDivElement>(null);
  const size = useObservedSize(previewRef);

  return (
    <section
      ref={previewRef}
      aria-label={ariaLabel}
      className="flex h-full min-h-0 min-w-0 flex-col"
      data-preview-height={size.height}
      data-preview-width={size.width}
      data-testid="preview-container"
    >
      {children}
    </section>
  );
}

export function EditorShell({
  activeFrameName,
  activePackName,
  bridge,
  session,
  commands,
  drawing,
  fullView: fullViewStore,
  platform,
  slots,
  workspace,
  onFilesDrop,
  onChatFilesDrop,
  persistenceStatus,
  missingFiles,
  onLayoutReady,
}: EditorShellProps)
{
  const { t } = useTranslation("editor");
  const editLock = useEditLock();
  const editLockRef = useRef(editLock);

  editLockRef.current = editLock;
  const preferences = usePreferences();
  const frameRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<EditorLayoutState>(EDITOR_LAYOUT_DEFAULTS);
  const layoutRef = useRef<EditorLayoutState>(EDITOR_LAYOUT_DEFAULTS);
  const [layoutLoaded, setLayoutLoaded] = useState(false);
  const [, setSessionRevision] = useState(0);
  const viewport = useObservedSize(frameRef, layoutLoaded);
  const drawingRef = useRef(drawing);
  drawingRef.current = drawing;
  const fullView = useFullViewActive(fullViewStore);
  const plan = EditorPanelPlanner.plan({ fullView, drawingActive: drawing.active, drawingSide: drawing.side });
  const planKey = `${plan.layers}|${plan.inspector}|${plan.chat}|${plan.rail}`;
  const animating = useLayoutTransition(planKey, FULL_VIEW_LAYOUT.transitionMs);
  const { folds, setFolded } = usePanelFolds();

  const stripped: Readonly<Record<EditorFoldablePanel, boolean>> = {
    layers: slots.strips !== undefined && folds.layers && plan.layers === "own",
    inspector: slots.strips !== undefined && folds.inspector && plan.inspector === "own",
    chat: slots.strips !== undefined && folds.chat && plan.chat,
  };

  const stripKey = `${stripped.layers}|${stripped.inspector}|${stripped.chat}`;

  useEffect(() => {
    const active = document.activeElement;
    const stranded = active === null || active === document.body || active.closest("[inert]") !== null;

    if (stranded) {
      frameRef.current?.querySelector<HTMLElement>('[data-testid="pack-canvas"]')?.focus();
    }
  }, [planKey, stripKey]);

  useEffect(() => {
    if (layoutLoaded) {
      return;
    }

    let disposed = false;

    void preferences
      .getEditorLayout()
      .then((stored) => {
        if (!disposed) {
          const decoded = EditorLayout.decode(stored, viewport);
          layoutRef.current = decoded;
          setLayout(decoded);
          setLayoutLoaded(true);
        }
      })
      .catch(() => {
        if (!disposed) {
          setLayoutLoaded(true);
        }
      });

    return () => {
      disposed = true;
    };
  }, [layoutLoaded, preferences, viewport]);

  useEffect(() => {
    if (layoutLoaded) {
      onLayoutReady?.();
    }
  }, [layoutLoaded, onLayoutReady]);

  const persistLayout = useCallback((next: EditorLayoutState): void => {
    if (EditorLayout.same(layoutRef.current, next)) {
      return;
    }

    layoutRef.current = next;
    void preferences.setEditorLayout(EditorLayout.encode(next)).catch(() => undefined);
  }, [preferences]);

  useEffect(() => {
    if (!layoutLoaded || viewport.width <= 0) {
      return;
    }

    persistLayout(EditorLayout.clamp(layoutRef.current, viewport));
  }, [layoutLoaded, persistLayout, viewport]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const direction = EditorShortcuts.matchNavigation(event);

      if (direction !== null) {
        event.preventDefault();
        void commands.execute(direction === "previous" ? "previous-document" : "next-document");

        return;
      }

      const command = EditorShortcuts.match(event);

      if (command === null) {
        return;
      }

      if (editLockRef.current.locked && (command === "undo" || command === "redo" || command === "duplicate-drawing")) {
        event.preventDefault();

        return;
      }

      if (command === "undo" || command === "redo" || command === "save") {
        InspectorEditCoordinator.for(session.engine).settle();
      }

      if (drawingRef.current.active && (command === "undo" || command === "redo")) {
        event.preventDefault();

        if (command === "undo") {
          drawingRef.current.undo();
        } else {
          drawingRef.current.redo();
        }

        return;
      }

      if (command === "duplicate-drawing") {
        if (drawingRef.current.active) {
          event.preventDefault();
          drawingRef.current.commands.duplicate();
        }

        return;
      }

      if (command === "save" && drawingRef.current.active) {
        drawingRef.current.flush();
      }

      if (command === "save" && !session.canSave) {
        return;
      }

      if (command === "undo" && !session.canUndo) {
        return;
      }

      if (command === "redo" && !session.canRedo) {
        return;
      }

      if (
        command !== "save"
        && command !== "undo"
        && command !== "redo"
        && !commands.isAvailable(command)
      ) {
        return;
      }

      event.preventDefault();
      void commands.execute(command);
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commands, session]);

  useEffect(() => {
    const unsubscribe = session.subscribe(() => {
      setSessionRevision((revision) => revision + 1);
    });

    return unsubscribe;
  }, [session]);

  const updateOuterLayout = (next: Readonly<Record<string, number>>): void => {
    const current = layoutRef.current;

    const nextLayout = EditorLayout.clamp({
      ...current,
      layersSize: next["layers"] ?? current.layersSize,
      inspectorSize: next["inspector"] ?? current.inspectorSize,
    }, viewport);

    persistLayout(nextLayout);
  };

  const updateVerticalLayout = (next: Readonly<Record<string, number>>): void => {
    const current = layoutRef.current;
    persistLayout(EditorLayout.clamp({ ...current, previewSize: next["preview"] ?? current.previewSize }, viewport));
  };

  const centerLayout = useMemo<Record<string, number>>(() => ({ preview: layout.previewSize, chat: 100 - layout.previewSize }), [layout]);

  const outerLayout = useMemo<Record<string, number>>(() => ({
    center: Math.max(1, 100 - layout.layersSize - layout.inspectorSize),
    layers: layout.layersSize,
    inspector: layout.inspectorSize,
  }), [layout]);

  const previewSurface = (): ReactNode => <PreviewSurface ariaLabel={t("panels.preview")}>{slots.preview}</PreviewSurface>;

  const strip = (panel: EditorFoldablePanel, edge: EditorPanelEdge): ReactNode =>
    stripped[panel] && (
      <PanelStrip className="absolute inset-0" edge={edge} label={t(`panels.names.${panel}`)}>
        {slots.strips?.[panel]}
      </PanelStrip>
    );

  const sidePanel = (content: EditorSidePanelContent, own: ReactNode, edge: EditorPanelEdge, panel: EditorFoldablePanel): ReactNode => (
    <div className="relative h-full min-w-0">
      <PanelSurface animating={animating} edge={edge} hidden={content === "hidden" || stripped[panel]}>
        {content === "drawing" ? slots.drawing : own}
      </PanelSurface>
      {strip(panel, edge)}
    </div>
  );

  const foldClasses = (panel: "layers" | "inspector" | "chat", folded: boolean): string | undefined => {
    if (!folded) {
      return undefined;
    }

    return cn(FULL_VIEW_LAYOUT.folded[panel], animating ? FULL_VIEW_LAYOUT.sliding[panel] : FULL_VIEW_LAYOUT.settled[panel]);
  };

  const renderCenter = (): ReactNode => (
    <ResizablePanelGroup
      className={cn("min-h-[500px] min-w-0 flex-1", foldClasses("chat", !plan.chat), stripped.chat && PANEL_STRIP_LAYOUT.chat)}
      defaultLayout={centerLayout}
      id="editor-center"
      orientation="vertical"
      onLayoutChanged={updateVerticalLayout}
      resizeTargetMinimumSize={{ coarse: 28, fine: 18 }}
    >
      <ResizablePanel
        defaultSize={EditorLayout.panelPercentage(layout.previewSize)}
        id="preview"
        maxSize={EditorLayout.panelPercentage(EDITOR_LAYOUT_LIMITS.maximumPreviewPercent)}
        minSize={EDITOR_LAYOUT_LIMITS.minimumPreviewHeight}
      >
        {previewSurface()}
      </ResizablePanel>
      <ResizableHandle aria-label={t("layout.previewChatSeparator")} className={cn((!plan.chat || stripped.chat) && "hidden")} withHandle />
      <ResizablePanel
        className="nosvg-chat-text"
        defaultSize={EditorLayout.panelPercentage(100 - layout.previewSize)}
        id="chat"
        maxSize={EditorLayout.panelPercentage(100 - EDITOR_LAYOUT_LIMITS.minimumPreviewPercent)}
        minSize={EDITOR_LAYOUT_LIMITS.minimumComposerHeight}
      >
        <div className="relative h-full min-h-0">
          <PanelSurface animating={animating} edge="bottom" hidden={!plan.chat || stripped.chat} label={t("panels.chat")} scrolls={false}>{slots.chat}</PanelSurface>
          {strip("chat", "bottom")}
        </div>
      </ResizablePanel>
    </ResizablePanelGroup>
  );

  const renderLayout = (): ReactNode => (
    <ResizablePanelGroup
      className={cn(
        "min-h-full min-w-[760px]",
        foldClasses("layers", plan.layers === "hidden"),
        foldClasses("inspector", plan.inspector === "hidden"),
        stripped.layers && PANEL_STRIP_LAYOUT.layers,
        stripped.inspector && PANEL_STRIP_LAYOUT.inspector,
      )}
      defaultLayout={outerLayout}
      id="editor-outer"
      onLayoutChanged={updateOuterLayout}
      resizeTargetMinimumSize={{ coarse: 28, fine: 18 }}
    >
      <ResizablePanel
        className="nosvg-panel-text"
        defaultSize={EditorLayout.panelPercentage(layout.layersSize)}
        id="layers"
        maxSize={EditorLayout.panelPercentage(EDITOR_LAYOUT_LIMITS.maximumLayersPercent)}
        minSize={EDITOR_LAYOUT_LIMITS.minimumLayersWidth}
      >
        {sidePanel(plan.layers, slots.layers, "left", "layers")}
      </ResizablePanel>
      <ResizableHandle
        aria-label={plan.layers === "drawing" ? t("drawing.panelSeparator") : t("layout.layersSeparator")}
        className={cn((plan.layers === "hidden" || stripped.layers) && "hidden")}
        withHandle
      />
      <ResizablePanel id="center" minSize={EDITOR_LAYOUT_LIMITS.minimumCenterWidth}>
        <div className="h-full min-h-0 min-w-0 overflow-auto">{renderCenter()}</div>
      </ResizablePanel>
      <ResizableHandle
        aria-label={plan.inspector === "drawing" ? t("drawing.panelSeparator") : t("layout.inspectorSeparator")}
        className={cn((plan.inspector === "hidden" || stripped.inspector) && "hidden")}
        withHandle
      />
      <ResizablePanel
        className="nosvg-panel-text"
        defaultSize={EditorLayout.panelPercentage(layout.inspectorSize)}
        id="inspector"
        maxSize={EditorLayout.panelPercentage(EDITOR_LAYOUT_LIMITS.maximumInspectorPercent)}
        minSize={EDITOR_LAYOUT_LIMITS.minimumInspectorWidth}
      >
        {sidePanel(plan.inspector, slots.inspector, "right", "inspector")}
      </ResizablePanel>
    </ResizablePanelGroup>
  );

  if (!layoutLoaded) {
    return <div ref={frameRef} className="flex h-dvh min-h-0" data-testid="editor-shell" />;
  }

  return (
    <div
      ref={frameRef}
      className="flex h-dvh min-h-0 flex-col"
      data-testid="editor-shell"
      onDragOver={(event) => {
        if (onFilesDrop !== undefined) {
          event.preventDefault();
        }
      }}
      onDrop={(event) => {
        if (onFilesDrop === undefined) {
          return;
        }

        event.preventDefault();
        const chatTarget = event.target instanceof Element ? event.target.closest('[data-testid="pack-chat-panel"]') : null;

        if (chatTarget !== null && onChatFilesDrop !== undefined) {
          onChatFilesDrop(Array.from(event.dataTransfer.files));

          return;
        }

        const position = { x: event.clientX, y: event.clientY };
        void BrowserFileDropReader.read(event.dataTransfer.files).then((inputs) => onFilesDrop(inputs, position));
      }}
    >
      <EditorToolbar
        bridge={bridge}
        commands={commands}
        platform={platform}
        session={session}
        {...(activeFrameName === undefined ? {} : { activeFrameName })}
        {...(activePackName === undefined ? {} : { activePackName })}
        {...(persistenceStatus === undefined ? {} : { persistenceStatus })}
        {...(missingFiles === undefined ? {} : { missingFiles })}
        {...(slots.projectSwitcher === undefined ? {} : { projectSwitcher: slots.projectSwitcher })}
        {...(slots.help === undefined ? {} : { help: slots.help })}
        {...(slots.strips === undefined ? {} : { layout: <PanelFoldToggles disabled={fullView} folds={folds} onFoldedChange={setFolded} /> })}
      />
      <WorkspaceRail className="min-h-0 min-w-0 flex-1" railAnimating={animating} railHidden={!plan.rail} workspace={workspace}>
        <div className="relative min-h-0 min-w-0 flex-1 overflow-auto">
          {renderLayout()}
        </div>
      </WorkspaceRail>
    </div>
  );
}
