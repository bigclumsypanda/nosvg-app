import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { LayerEditCommitResult } from "@/Application/Drawing/Interfaces/LayerEditCommitResult";
import type { DrawingPanelSide } from "@/Application/Preferences/Types/DrawingPanelSide";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { DRAWING_DEFAULT_COLOR } from "@/Domain/Drawing/Config/DrawingBrushDefaults";
import type { DrawingBrush } from "@/Domain/Drawing/Interfaces/DrawingBrush";
import { DrawingStrokeFactory } from "@/Domain/Drawing/Models/DrawingStrokeFactory";
import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";
import type { PathNodeRef } from "@/Domain/Editing/Interfaces/PathNodeRef";
import { EditStructure } from "@/Domain/Editing/Models/EditStructure";
import { EditTree } from "@/Domain/Editing/Models/EditTree";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { usePreferences } from "@/Views/Providers/Preferences/preferences-context";

import { DRAWING_TOOL_OPTION_DEFAULTS } from "../../Models/Editor/Drawing/Config/DrawingToolOptionsConfig";
import type { DrawingModeController } from "../../Models/Editor/Drawing/Interfaces/DrawingModeController";
import type { DrawingToolOptions } from "../../Models/Editor/Drawing/Interfaces/DrawingToolOptions";
import type { DrawingToolSettingsMap } from "../../Models/Editor/Drawing/Interfaces/DrawingToolSettingsMap";
import { DrawingCommandSet } from "../../Models/Editor/Drawing/Models/DrawingCommandSet";
import { DrawingSessionHost } from "../../Models/Editor/Drawing/Models/DrawingSessionHost";
import { DrawingStrokeElements } from "../../Models/Editor/Drawing/Models/DrawingStrokeElements";
import { DrawingToolSettingsStore } from "../../Models/Editor/Drawing/Models/DrawingToolSettingsStore";

export type DrawingModeInput = {
  readonly projectFiles: OpenProjectFileService;
  readonly activeFrameId: FrameId | null;
  readonly liveFrameId: FrameId | null;
  readonly agentRunning: boolean;
  readonly onChanged: () => void;
  readonly notify: (message: string, tone: "info" | "error") => void;
};

export function useDrawingMode(input: DrawingModeInput): DrawingModeController
{
  const { t } = useTranslation("editor");
  const preferences = usePreferences();
  const inputRef = useRef(input);
  inputRef.current = input;
  const [revision, setRevision] = useState(0);
  const bump = useCallback((): void => setRevision((value) => value + 1), []);

  const hostRef = useRef<DrawingSessionHost | null>(null);

  if (hostRef.current === null) {
    hostRef.current = new DrawingSessionHost({
      projectFiles: () => inputRef.current.projectFiles,
      labels: {
        layerName: (index) => t("drawing.layerName", { index }),
        description: t("drawing.layerDescription"),
        agentLockReason: (name) => t("drawing.agentLockReason", { name }),
      },
      onCommitted: (result: LayerEditCommitResult) => {
        inputRef.current.onChanged();

        if (result.removedParameters.length > 0) {
          inputRef.current.notify(t("drawing.controlsRemoved", { names: result.removedParameters.join(", ") }), "info");
        }
      },
      onAgentRefused: () => inputRef.current.notify(t("drawing.agentRefused"), "info"),
    });
  }

  const host = hostRef.current;
  const [active, setActive] = useState(false);
  const [side, setSideValue] = useState<DrawingPanelSide>("left");
  const [tool, setToolValue] = useState<DrawingToolKind>("pen");
  const [handActive, setHandActive] = useState(false);
  const [toolSettings, setToolSettings] = useState<DrawingToolSettingsMap>(() => DrawingToolSettingsStore.initial());
  const [color, setColor] = useState<string>(DRAWING_DEFAULT_COLOR);
  const [options, setOptionsValue] = useState<DrawingToolOptions>(DRAWING_TOOL_OPTION_DEFAULTS);
  const [isolation, setIsolation] = useState(true);
  const [selection, setSelectionValue] = useState<readonly string[]>([]);
  const [nodeSelection, setNodeSelectionValue] = useState<readonly PathNodeRef[]>([]);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const nodeSelectionRef = useRef(nodeSelection);
  nodeSelectionRef.current = nodeSelection;

  const select = useCallback((keys: readonly string[]): void => {
    setSelectionValue(keys);
    setNodeSelectionValue([]);
  }, []);

  const leave = useCallback((): void => {
    host.close(inputRef.current.liveFrameId);
    select([]);
    setActive(false);
    bump();
  }, [bump, host, select]);

  const enter = useCallback((opened: boolean, nextTool: DrawingToolKind): void => {
    if (!opened) {
      return;
    }

    select([]);
    setToolValue(nextTool);
    setHandActive(false);
    setActive(true);
    bump();
  }, [bump, select]);

  const toggle = useCallback((): void => {
    if (host.session !== null) {
      leave();

      return;
    }

    const { activeFrameId, agentRunning } = inputRef.current;

    if (activeFrameId !== null && !agentRunning) {
      enter(host.openNew(activeFrameId), "pen");
    }
  }, [enter, host, leave]);

  const editLayer = useCallback((layerId: string, frameId?: FrameId): void => {
    const { activeFrameId, agentRunning } = inputRef.current;
    const target = frameId ?? activeFrameId;

    if (target === null || agentRunning) {
      return;
    }

    host.close(inputRef.current.liveFrameId);
    enter(host.openLayer(target, layerId), "select");
  }, [enter, host]);

  const editBlocker = useCallback((layerId: string, frameId?: FrameId) => (inputRef.current.agentRunning ? "agent-running" : host.blocker(frameId ?? inputRef.current.activeFrameId, layerId)), [host]);

  const startLayer = useCallback((): void => {
    const frameId = host.frameId;
    host.close(inputRef.current.liveFrameId);

    if (frameId !== null) {
      enter(host.openNew(frameId), "pen");
    }
  }, [enter, host]);

  const flush = useCallback((): void => host.commit(inputRef.current.liveFrameId), [host]);

  const apply = useCallback((change: (root: SvgElement) => SvgElement, selectKeys?: readonly string[]): void => {
    const session = host.session;

    if (session === null) {
      return;
    }

    if (session.apply(change)) {
      bump();
    }

    if (selectKeys !== undefined) {
      select(selectKeys);
    }
  }, [bump, host, select]);

  const place = useCallback((element: SvgElement, definitions: readonly SvgElement[], selectIt = false): void => {
    const session = host.session;

    if (session === null) {
      return;
    }

    let placedKey = "";

    apply((root) => {
      const placed = EditStructure.place(root, element, { base: session.base, nextKey: session.nextKey, definitions });
      placedKey = placed.key;

      return placed.root;
    });

    if (selectIt && placedKey.length > 0) {
      select([placedKey]);
    }
  }, [apply, host, select]);

  const commandSet = useMemo(() =>
    new DrawingCommandSet({
      session: () => host.session,
      selection: () => selectionRef.current,
      setSelection: select,
      nodeSelection: () => nodeSelectionRef.current,
      setNodeSelection: setNodeSelectionValue,
      viewBox: () => {
        const frameId = host.frameId;
        const engine = frameId === null ? null : inputRef.current.projectFiles.coordinator()?.adapterFor(frameId).engine;

        return engine?.manifest.canvas.viewBox ?? { minX: 0, minY: 0, width: 0, height: 0 };
      },
      changed: bump,
    }), [bump, host, select]);

  const brush = useMemo<DrawingBrush>(() => ({ color, ...toolSettings[tool] }), [color, tool, toolSettings]);
  const brushRef = useRef(brush);
  brushRef.current = brush;

  const addText = useCallback((text: { readonly origin: Point; readonly text: string }): void => {
    const stroke = DrawingStrokeFactory.createText({ origin: text.origin, text: text.text, brush: brushRef.current });
    const target = host.target;
    const built = stroke === null || target === null ? null : DrawingStrokeElements.of(stroke, target.layerId);

    if (built !== null) {
      place(built.element, built.definitions);
    }
  }, [host, place]);

  const setTool = useCallback((next: DrawingToolKind): void => {
    setToolValue(next);
    setHandActive(false);
    setNodeSelectionValue([]);
  }, []);

  const setBrush = useCallback((patch: Partial<DrawingBrush>): void => {
    if (patch.color !== undefined) {
      setColor(patch.color);
    }

    setToolSettings((current) => DrawingToolSettingsStore.patch(current, tool, patch));
  }, [tool]);

  const setSide = useCallback((next: DrawingPanelSide): void => {
    setSideValue(next);
    void preferences.setDrawingPanel({ side: next }).catch(() => undefined);
  }, [preferences]);

  useEffect(() => {
    let disposed = false;

    void preferences.getDrawingPanel().then((panel) => {
      if (!disposed) {
        setSideValue(panel.side);
      }
    }).catch(() => undefined);

    return () => {
      disposed = true;
    };
  }, [preferences]);

  useEffect(() => {
    if (active && host.frameId !== input.activeFrameId) {
      leave();
    }
  }, [active, host, input.activeFrameId, leave]);

  useEffect(() => () => host.close(inputRef.current.liveFrameId), [host]);

  const session = host.session;
  const liveSelection = session === null ? [] : selection.filter((key) => EditTree.locate(session.root, key) !== undefined);

  return {
    active,
    available: input.activeFrameId !== null && !input.agentRunning,
    agentRunning: input.agentRunning,
    target: host.target,
    session,
    revision,
    side,
    isolation,
    tool,
    handActive,
    brush,
    eraserWidth: toolSettings.eraser.width,
    options,
    selection: liveSelection,
    nodeSelection,
    canUndo: session?.canUndo ?? false,
    canRedo: session?.canRedo ?? false,
    commands: commandSet.commands,
    nodes: commandSet.nodes,
    toggle,
    editLayer,
    editBlocker,
    startLayer,
    flush,
    setTool,
    selectHand: () => setHandActive(true),
    setBrush,
    resetTool: () => setToolSettings((current) => DrawingToolSettingsStore.reset(current, tool)),
    setOptions: (patch) => setOptionsValue((current) => ({ ...current, ...patch })),
    setSide,
    setIsolation,
    select,
    selectNodes: setNodeSelectionValue,
    apply,
    place,
    addText,
    undo: () => {
      if (session?.undo() === true) {
        bump();
      }
    },
    redo: () => {
      if (session?.redo() === true) {
        bump();
      }
    },
    notifyChanged: bump,
  };
}
