import { type Ref, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { cn } from "@/Views/Lib/Cn/cn";
import { CanvasFontEmbedding } from "@/Views/Lib/Fonts/CanvasFontEmbedding";

import { DrawingTextInput } from "../../../Components/Editor/Drawing/DrawingTextInput";
import { PackCanvasToolbar } from "../../../Components/Editor/Workspace/PackCanvasToolbar";
import { useCanvasScreenAnchor } from "../../../Hooks/Editor/useCanvasScreenAnchor";
import { useDrawingOverlay } from "../../../Hooks/Editor/useDrawingOverlay";
import { useFullViewActive } from "../../../Hooks/Editor/useFullViewActive";
import { usePackCanvasAgentCues } from "../../../Hooks/Editor/usePackCanvasAgentCues";
import { usePackCanvasCamera } from "../../../Hooks/Editor/usePackCanvasCamera";
import { usePackCanvasDrawing } from "../../../Hooks/Editor/usePackCanvasDrawing";
import { usePackCanvasGestures } from "../../../Hooks/Editor/usePackCanvasGestures";
import { usePackCanvasKeyboard } from "../../../Hooks/Editor/usePackCanvasKeyboard";
import { usePackCanvasLayerGestures } from "../../../Hooks/Editor/usePackCanvasLayerGestures";
import { usePackCanvasLivePreview } from "../../../Hooks/Editor/usePackCanvasLivePreview";
import { usePackCanvasPaintWarmup } from "../../../Hooks/Editor/usePackCanvasPaintWarmup";
import { usePackCanvasPointer } from "../../../Hooks/Editor/usePackCanvasPointer";
import { type PackCanvasPaint, usePackCanvasSurface } from "../../../Hooks/Editor/usePackCanvasSurface";
import { usePackCanvasTouch } from "../../../Hooks/Editor/usePackCanvasTouch";
import { usePackCanvasWheel } from "../../../Hooks/Editor/usePackCanvasWheel";
import type { AgentCanvasCueBus } from "../../../Models/Editor/AgentFollow/Models/AgentCanvasCueBus";
import { DRAWING_ISOLATION_ALPHA } from "../../../Models/Editor/Drawing/Config/DrawingToolOptionsConfig";
import type { DrawingModeController } from "../../../Models/Editor/Drawing/Interfaces/DrawingModeController";
import { FULL_VIEW_LAYOUT } from "../../../Models/Editor/Layout/Config/FullViewLayoutConfig";
import type { FullViewController } from "../../../Models/Editor/Layout/Interfaces/FullViewController";
import { ArtworkImageCache } from "../../../Models/Editor/Workspace/Canvas/ArtworkImageCache";
import { ArtworkRasterCache } from "../../../Models/Editor/Workspace/Canvas/ArtworkRasterCache";
import { ArtworkRevealScene } from "../../../Models/Editor/Workspace/Canvas/ArtworkRevealScene";
import { ArtworkRevealTimeline } from "../../../Models/Editor/Workspace/Canvas/ArtworkRevealTimeline";
import { CanvasSceneBuilder } from "../../../Models/Editor/Workspace/Canvas/CanvasSceneBuilder";
import { DeferredFrameView } from "../../../Models/Editor/Workspace/Canvas/DeferredFrameView";
import { FrameLayerGeometry } from "../../../Models/Editor/Workspace/Canvas/FrameLayerGeometry";
import { FrameLocalSpace } from "../../../Models/Editor/Workspace/Canvas/FrameLocalSpace";
import { FramePaintCache } from "../../../Models/Editor/Workspace/Canvas/FramePaintCache";
import type { CanvasFrameView } from "../../../Models/Editor/Workspace/Canvas/Interfaces/CanvasFrameView";
import type { CanvasLabelHit } from "../../../Models/Editor/Workspace/Canvas/Interfaces/CanvasLabelHit";
import type { CanvasMeasure } from "../../../Models/Editor/Workspace/Canvas/Interfaces/CanvasMeasure";
import { LiveFramePreviewOverlay } from "../../../Models/Editor/Workspace/Canvas/LiveFramePreviewOverlay";
import { PackCanvasHitTest } from "../../../Models/Editor/Workspace/Canvas/PackCanvasHitTest";
import { PackCanvasRenderer } from "../../../Models/Editor/Workspace/Canvas/PackCanvasRenderer";
import { PackFrameOrder } from "../../../Models/Editor/Workspace/Canvas/PackFrameOrder";
import { CANVAS_ZOOM_CONFIG } from "../../../Models/Editor/Workspace/Config/CanvasZoomConfig";
import type { CanvasTool } from "../../../Models/Editor/Workspace/Interfaces/CanvasTool";
import type { PackCanvasHandle } from "../../../Models/Editor/Workspace/Interfaces/PackCanvasHandle";
import type { WorkspaceSelection } from "../../../Models/Editor/Workspace/Interfaces/WorkspaceSelection";
import { EditLockChip } from "./EditLockChip";

const NO_LAYERS: readonly string[] = [];

export type PackCanvasProps = {
  readonly ref?: Ref<PackCanvasHandle>;
  readonly projectFiles: OpenProjectFileService;
  readonly project: ProjectFile;
  readonly selection: WorkspaceSelection;
  readonly agentCues?: AgentCanvasCueBus;
  readonly selectedLayerIds?: readonly string[];
  readonly liveFrameId?: FrameId | null;
  readonly drawing: DrawingModeController;
  readonly fullView?: FullViewController;
  readonly onSelectFrame: (frameId: FrameId) => void;
  readonly onSelectLayers?: (ids: readonly string[]) => void;
  readonly onEmptyClick?: () => void;
};

export function PackCanvas(props: PackCanvasProps)
{
  const { ref, projectFiles, project, selection, drawing, onSelectFrame } = props;
  const selectedLayerIds = props.selectedLayerIds ?? NO_LAYERS;
  const { t } = useTranslation("editor");
  const [tool, setTool] = useState<CanvasTool>("hand");
  const [rulersShown, setRulersShown] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [textAnchor, setTextAnchor] = useState<{ readonly local: Point; readonly x: number; readonly y: number } | null>(null);
  const pointerTool: CanvasTool = drawing.active && drawing.handActive ? "hand" : tool;
  const toolRef = useRef(pointerTool);
  toolRef.current = pointerTool;
  const spaceHeldRef = useRef(false);
  const labelsRef = useRef<readonly CanvasLabelHit[]>([]);
  const imagesRef = useRef<ArtworkImageCache | null>(null);
  const rastersRef = useRef<ArtworkRasterCache | null>(null);
  const paintRef = useRef<PackCanvasPaint>(() => undefined);
  const [reveals] = useState(() => new ArtworkRevealTimeline());

  if (imagesRef.current === null) {
    imagesRef.current = new ArtworkImageCache();
  }

  if (rastersRef.current === null) {
    rastersRef.current = new ArtworkRasterCache(imagesRef.current);
  }

  useEffect(() => () => {
    imagesRef.current?.clear();
    imagesRef.current = null;
    rastersRef.current?.dispose();
    rastersRef.current = null;
  }, []);

  const activePack = project.packs.find((pack) => pack.id === selection.activePackId) ?? project.packs[0] ?? null;
  const orderedFrames = useMemo(() => PackFrameOrder.resolve(project, activePack?.frameOrder ?? null), [project, activePack]);
  const surface = usePackCanvasSurface(useCallback<PackCanvasPaint>((context, size) => paintRef.current(context, size), []));
  const activeFrame = orderedFrames.find((frame) => frame.id === selection.activeFrameId) ?? null;
  const confineTo = drawing.active && activeFrame !== null ? activeFrame.rect : null;

  const camera = usePackCanvasCamera({
    viewportSize: surface.viewportSize,
    orderedFrames,
    confineTo,
    projectId: project.id,
    activeFrameId: selection.activeFrameId,
    onCameraChange: surface.requestRender,
  });

  useCanvasScreenAnchor(surface.viewportRef, useFullViewActive(props.fullView?.store), { durationMs: FULL_VIEW_LAYOUT.transitionMs + 80, panBy: camera.panBy });
  const { requestRender } = surface;

  const livePreviewRef = usePackCanvasLivePreview({ projectFiles, liveFrameId: props.liveFrameId ?? null, requestRender });

  useEffect(() =>
    CanvasFontEmbedding.subscribe(() => {
      imagesRef.current?.invalidate();
      requestRender();
    }), [requestRender]);

  const frames = usePackCanvasGestures({ activePack, orderedFrames, projectFiles, requestRender });

  const layers = usePackCanvasLayerGestures({
    projectFiles,
    orderedFrames,
    activeFrameId: selection.activeFrameId,
    selectedLayerIds,
    liveFrameId: props.liveFrameId ?? null,
    requestRender,
  });

  usePackCanvasAgentCues({
    cues: props.agentCues ?? null,
    orderedFrames,
    camera,
    measureLayers: (frameId) => {
      const frame = orderedFrames.find((candidate) => candidate.id === frameId);
      const coordinator = projectFiles.coordinator();

      if (frame === undefined || coordinator === null) {
        return [];
      }

      try {
        return FrameLayerGeometry.measureFrame(coordinator.adapterFor(frame.id).engine, frame, coordinator.state.sortingLayers);
      } catch {
        return [];
      }
    },
    reveals,
    isCameraHeld: () => drawing.active || frames.hasGesture() || layers.hasGesture(),
    requestRender,
  });

  const { onSelectLayers, onEmptyClick } = props;
  const selectLayers = useCallback((ids: readonly string[]): void => onSelectLayers?.(ids), [onSelectLayers]);

  const sketchLayerId = drawing.active ? drawing.target?.layerId ?? null : null;
  const frameOpacity = drawing.active && drawing.isolation ? DRAWING_ISOLATION_ALPHA : 1;

  const sortingLayers = project.sortingLayers;
  const [framePaint] = useState(() => new FramePaintCache());

  const frameViews = useMemo<readonly CanvasFrameView[]>(() =>
    orderedFrames.map((frame) => {
      const active = frame.id === selection.activeFrameId;
      const sketch = sketchLayerId !== null && active ? { layerId: sketchLayerId, opacity: frameOpacity } : null;

      return DeferredFrameView.of({ frame, active, paint: framePaint, sortingLayers, sketch });
    }), [frameOpacity, framePaint, orderedFrames, selection.activeFrameId, sketchLayerId, sortingLayers]);

  usePackCanvasPaintWarmup({ frames: orderedFrames, frameViews, requestRender });

  const drawingSpace = useMemo(() => activeFrame === null ? null : FrameLocalSpace.of(activeFrame), [activeFrame]);

  const hitFrames = useCallback((): readonly { readonly id: string; readonly rect: FrameRect }[] => {
    return orderedFrames.map((frame) => ({ id: frame.id, rect: frames.previewedRect(frame.id, frame.rect) }));
  }, [frames, orderedFrames]);

  const toWorld = useCallback((clientX: number, clientY: number): Point | null => {
    const canvas = surface.canvasRef.current;
    const current = camera.cameraRef.current;

    if (canvas === null || current.zoom <= 0) {
      return null;
    }

    const bounds = canvas.getBoundingClientRect();

    return { x: (clientX - bounds.left - current.pan.x) / current.zoom, y: (clientY - bounds.top - current.pan.y) / current.zoom };
  }, [camera.cameraRef, surface.canvasRef]);

  const measureFor = (layerSelection: FrameRect | null): CanvasMeasure | null => {
    const activeFrame = orderedFrames.find((frame) => frame.id === selection.activeFrameId);

    if (!rulersShown || activeFrame === undefined) {
      return null;
    }

    const space = FrameLocalSpace.of(activeFrame);

    return {
      space: { ...space, rect: frames.previewedRect(activeFrame.id, space.rect) },
      target: selectedLayerIds.length === 1 ? layerSelection : null,
    };
  };

  const drawingPointer = usePackCanvasDrawing({
    drawing,
    space: drawingSpace,
    spaceHeldRef,
    toWorld,
    zoom: () => camera.cameraRef.current.zoom,
    requestRender,
    onPlaceText: (anchor) => {
      const bounds = surface.viewportRef.current?.getBoundingClientRect();

      setTextAnchor({
        local: anchor.local,
        x: anchor.clientX - (bounds?.left ?? 0),
        y: anchor.clientY - (bounds?.top ?? 0),
      });
    },
  });

  useEffect(() => {
    if (!drawing.active || drawing.tool !== "text") {
      setTextAnchor(null);
    }
  }, [drawing.active, drawing.tool]);

  const editCandidate = selectedLayerIds.length === 1 ? selectedLayerIds[0] ?? null : null;
  const editBlocker = editCandidate === null ? "no-selection" : drawing.editBlocker(editCandidate);
  const layerEditActive = drawing.active && drawing.target !== null && !drawing.target.isNewLayer;

  const layerEditState = {
    active: layerEditActive,
    reason: editBlocker === null ? null : t(`drawing.editBlocked.${editBlocker}`),
    onToggle: () => {
      if (layerEditActive) {
        drawing.toggle();

        return;
      }

      if (editCandidate !== null) {
        drawing.editLayer(editCandidate);
      }
    },
  };

  const { refreshCursor } = drawingPointer;

  useEffect(() => {
    const canvas = surface.canvasRef.current;

    if (canvas !== null) {
      canvas.style.cursor = drawing.active && !drawing.handActive ? refreshCursor() : "";
    }
  }, [drawing.active, drawing.handActive, drawing.tool, refreshCursor, surface.canvasRef]);

  const drawingOverlay = useDrawingOverlay({
    drawing,
    frame: activeFrame,
    space: drawingSpace,
    sortingLayers,
    previewedRect: frames.previewedRect,
    gesturePaint: drawingPointer.gesturePaint,
    cursor: drawingPointer.cursor,
  });

  paintRef.current = (context, size) => {
    const images = imagesRef.current;
    const rasters = rastersRef.current;

    if (images === null || rasters === null) {
      return;
    }

    const activeBoxes = selection.activeFrameId === null ? [] : layers.boxesFor(selection.activeFrameId);
    const revealPaints = ArtworkRevealScene.build({ timeline: reveals, frameViews, images, onImageReady: requestRender, now: performance.now() });
    const layerSelection = layers.selectionBounds();

    const scene = CanvasSceneBuilder.build({
      frameViews: LiveFramePreviewOverlay.apply(frameViews, orderedFrames, livePreviewRef.current),
      size,
      tool: toolRef.current,
      camera: camera.cameraRef.current,
      previewedRect: frames.previewedRect,
      guides: [...frames.snapGuides(), ...layers.snapGuides()],
      layerSelection,
      layerSelectionMovable: activeBoxes.filter((box) => selectedLayerIds.includes(box.id)).every((box) => !box.locked),
      hover: layers.hoverBounds(),
      ...(toolRef.current === "outline" ? { outlines: layers.outlines() } : {}),
      layerDrag: layers.overlay(),
      reveals: revealPaints,
      rotation: layers.rotation(),
      drawing: drawingOverlay(),
      measure: measureFor(layerSelection),
    });

    labelsRef.current = PackCanvasRenderer.render(context, scene, { images, rasters }, requestRender);

    if (reveals.isAnimating()) {
      requestRender();
    }
  };

  useEffect(() => {
    requestRender();
  });

  const pointer = usePackCanvasPointer({
    tool: pointerTool,
    activeFrameId: selection.activeFrameId,
    selectedLayerIds,
    camera,
    frames,
    layers,
    hitFrames,
    labelsRef,
    spaceHeldRef,
    toWorld,
    requestRender,
    onSelectFrame,
    onSelectLayers: selectLayers,
    onEmptyClick: () => onEmptyClick?.(),
  });

  const { zoomCenter } = camera;
  const zoomIn = useCallback(() => zoomCenter(CANVAS_ZOOM_CONFIG.stepFactor), [zoomCenter]);
  const zoomOut = useCallback(() => zoomCenter(1 / CANVAS_ZOOM_CONFIG.stepFactor), [zoomCenter]);

  const toggleRulers = useCallback((): void => setRulersShown((shown) => !shown), []);

  const zoomToSelection = useCallback((): void => {
    const layerBounds = layers.selectionBounds();

    if (layerBounds !== null) {
      camera.focusRects([layerBounds]);

      return;
    }

    if (selection.activeFrameId !== null) {
      camera.focusFrame(selection.activeFrameId);
    }
  }, [camera, layers, selection.activeFrameId]);

  const keyboard = usePackCanvasKeyboard({
    drawing: drawing.active,
    activeFrameId: selection.activeFrameId,
    selectedLayerIds,
    frames,
    layers,
    spaceHeldRef,
    onToolChange: setTool,
    onToggleRulers: toggleRulers,
    onZoomToSelection: zoomToSelection,
    onSelectLayers: selectLayers,
    onSpaceChange: setSpaceHeld,
  });

  useImperativeHandle(ref, () => ({
    zoomIn: () => camera.zoomCenter(CANVAS_ZOOM_CONFIG.stepFactor),
    zoomOut: () => camera.zoomCenter(1 / CANVAS_ZOOM_CONFIG.stepFactor),
    resetCamera: () => camera.fitPack(),
    fitPack: () => camera.fitPack(),
    focusFrame: (frameId: FrameId) => camera.focusFrame(frameId),
    dropTargetAt: (clientX: number, clientY: number) => {
      const point = toWorld(clientX, clientY);
      const frameId = point === null ? null : PackCanvasHitTest.frameAt(hitFrames(), selection.activeFrameId, point);
      const frame = orderedFrames.find((candidate) => candidate.id === frameId);

      if (point === null || frame === undefined) {
        return null;
      }

      return { frameId: frame.id, anchor: FrameLocalSpace.toLocalPoint(FrameLocalSpace.of(frame), point) };
    },
  }), [camera, hitFrames, orderedFrames, selection.activeFrameId, toWorld]);

  const penSeenRef = useRef(false);

  const touch = usePackCanvasTouch({
    zoomAt: camera.zoomAt,
    panBy: camera.panBy,
    origin: () => {
      const bounds = surface.canvasRef.current?.getBoundingClientRect();

      return { x: bounds?.left ?? 0, y: bounds?.top ?? 0 };
    },
    cancelOtherGestures: () => {
      drawingPointer.cancelGesture();
      pointer.cancelGesture();
    },
    singleFingerPans: () => drawing.active && penSeenRef.current,
    onTap: (fingers) => {
      if (drawing.active && fingers === 2) {
        drawing.undo();
      }

      if (drawing.active && fingers === 3) {
        drawing.redo();
      }
    },
  });

  usePackCanvasWheel(surface.viewportRef, {
    zoomAt: camera.zoomAt,
    panBy: camera.panBy,
    zoomsOnPlainWheel: () => toolRef.current === "hand",
    origin: () => {
      const bounds = surface.canvasRef.current?.getBoundingClientRect();

      return { x: bounds?.left ?? 0, y: bounds?.top ?? 0 };
    },
  });

  if (activePack === null) {
    return null;
  }

  return (
    <div
      ref={surface.viewportRef}
      aria-label={t("workspace.canvasTitle")}
      className="relative h-full min-h-0 min-w-0 touch-none overflow-hidden bg-muted outline-none"
      data-testid="pack-canvas"
      tabIndex={0}
      onKeyDown={keyboard.handleCanvasKeyDown}
    >
      <EditLockChip rulersShown={rulersShown} />
      <PackCanvasToolbar
        drawingActive={drawing.active}
        drawingAvailable={drawing.available}
        rulersShown={rulersShown}
        tool={tool}
        zoomPercent={Math.max(1, Math.round(camera.camera.zoom * 100))}
        onRulersShownChange={setRulersShown}
        onToggleDrawing={drawing.toggle}
        layerEdit={layerEditState}
        onToolChange={setTool}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onFitPack={camera.fitPack}
        canZoomToSelection={selection.activeFrameId !== null}
        onZoomToSelection={zoomToSelection}
        {...(props.fullView === undefined ? {} : { fullView: props.fullView })}
      />
      <canvas
        ref={surface.canvasRef}
        aria-label={t("workspace.canvasDescription")}
        className={cn("absolute top-0 left-0 block touch-none select-none", spaceHeld && "cursor-grab", pointer.panning && "cursor-grabbing")}
        data-testid="pack-canvas-surface"
        onDoubleClick={(event) => {
          if (drawingPointer.handleDoubleClick(event)) {
            event.preventDefault();
            requestRender();
          }
        }}
        onPointerCancel={(event) => {
          if (!touch.handlePointerCancel(event) && !drawingPointer.handlePointerCancel(event)) {
            pointer.handlePointerCancel(event);
          }
        }}
        onPointerDown={(event) => {
          if (event.defaultPrevented) {
            return;
          }

          if (event.pointerType === "pen") {
            penSeenRef.current = true;
          }

          if (!touch.handlePointerDown(event) && !drawingPointer.handlePointerDown(event)) {
            pointer.handlePointerDown(event);
          }
        }}
        onPointerLeave={() => {
          drawingPointer.handlePointerLeave();
          pointer.handlePointerLeave();
        }}
        onPointerMove={(event) => {
          if (touch.handlePointerMove(event)) {
            return;
          }

          if (pointer.panning || !drawingPointer.handlePointerMove(event)) {
            pointer.handlePointerMove(event);
          }

          const drawingCursor = drawing.active && !drawing.handActive && !spaceHeld && !pointer.panning;
          event.currentTarget.style.cursor = drawingCursor ? drawingPointer.cursorStyle() : "";
        }}
        onPointerUp={(event) => {
          if (!touch.handlePointerUp(event) && !drawingPointer.handlePointerUp(event)) {
            pointer.handlePointerUp(event);
          }
        }}
      />
      {textAnchor !== null && drawingSpace !== null && (
        <DrawingTextInput
          color={drawing.brush.color}
          fontSizePx={drawing.brush.width * camera.camera.zoom * FrameLocalSpace.scale(drawingSpace).x}
          x={textAnchor.x}
          y={textAnchor.y}
          onCancel={() => setTextAnchor(null)}
          onCommit={(text) => {
            setTextAnchor(null);
            drawing.addText({ origin: textAnchor.local, text });
          }}
        />
      )}
      <span className="sr-only">{t("workspace.canvasDescription")}</span>
    </div>
  );
}
