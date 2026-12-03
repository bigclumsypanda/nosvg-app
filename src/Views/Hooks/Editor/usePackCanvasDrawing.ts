import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useEffect, useRef } from "react";

import type { Point } from "@/Domain/Geometry/Interfaces/Point";

import { DRAWING_ARROW_KEYS } from "../../Models/Editor/Drawing/Config/DrawingArrowKeys";
import { DRAWING_HANDLE_STYLE } from "../../Models/Editor/Drawing/Config/DrawingHandleStyle";
import type { DrawingGesture } from "../../Models/Editor/Drawing/Interfaces/DrawingGesture";
import type { DrawingGestureContext } from "../../Models/Editor/Drawing/Interfaces/DrawingGestureContext";
import type { DrawingGesturePaint } from "../../Models/Editor/Drawing/Interfaces/DrawingGesturePaint";
import type { DrawingModeController } from "../../Models/Editor/Drawing/Interfaces/DrawingModeController";
import type { DrawingModifiers } from "../../Models/Editor/Drawing/Interfaces/DrawingModifiers";
import { DrawingBezierBuilder } from "../../Models/Editor/Drawing/Models/DrawingBezierBuilder";
import { DrawingCanvasClicks } from "../../Models/Editor/Drawing/Models/DrawingCanvasClicks";
import { DrawingCursorResolver } from "../../Models/Editor/Drawing/Models/DrawingCursorResolver";
import { DrawingEraseGesture } from "../../Models/Editor/Drawing/Models/DrawingEraseGesture";
import { DrawingKeyCommands } from "../../Models/Editor/Drawing/Models/DrawingKeyCommands";
import { DrawingNodeTargets } from "../../Models/Editor/Drawing/Models/DrawingNodeTargets";
import { DrawingPointerInput } from "../../Models/Editor/Drawing/Models/DrawingPointerInput";
import { CanvasKeyTargets } from "../../Models/Editor/Workspace/Canvas/CanvasKeyTargets";
import { CanvasPointerCapture } from "../../Models/Editor/Workspace/Canvas/CanvasPointerCapture";
import { CanvasPointerReach } from "../../Models/Editor/Workspace/Canvas/CanvasPointerReach";
import { FrameLocalSpace } from "../../Models/Editor/Workspace/Canvas/FrameLocalSpace";
import type { FrameSpace } from "../../Models/Editor/Workspace/Canvas/Interfaces/FrameSpace";

type CanvasPointerEvent = ReactPointerEvent<HTMLCanvasElement>;

type DrawingCursor = { readonly center: Point; readonly radius: number; readonly erasing: boolean };

export type PackCanvasDrawingDeps = {
  readonly drawing: DrawingModeController;
  readonly space: FrameSpace | null;
  readonly spaceHeldRef: RefObject<boolean>;
  readonly toWorld: (clientX: number, clientY: number) => Point | null;
  readonly zoom: () => number;
  readonly requestRender: () => void;
  readonly onPlaceText: (anchor: { readonly local: Point; readonly clientX: number; readonly clientY: number }) => void;
};

const PAINTING_TOOLS = new Set(["pen", "brush", "marker", "airbrush", "line", "rect", "ellipse", "star", "spiral", "eraser", "bezier", "text"]);

export function usePackCanvasDrawing(deps: PackCanvasDrawingDeps)
{
  const depsRef = useRef(deps);
  depsRef.current = deps;
  const cursorRef = useRef<DrawingCursor | null>(null);
  const pointerRef = useRef<number | null>(null);
  const gestureRef = useRef<DrawingGesture | null>(null);
  const cursorStyleRef = useRef("default");
  const lastPointRef = useRef<Point | null>(null);
  const bezierRef = useRef(new DrawingBezierBuilder());
  const hoverRef = useRef<DrawingGesturePaint["outlines"]>(undefined);
  const penErasingRef = useRef(false);

  const toLocal = useCallback((clientX: number, clientY: number): Point | null => {
    const { space, toWorld } = depsRef.current;
    const world = toWorld(clientX, clientY);

    return space === null || world === null ? null : FrameLocalSpace.toLocalPoint(space, world);
  }, []);

  const pointerTypeRef = useRef("mouse");

  const pixel = useCallback((): number => {
    const { space, zoom } = depsRef.current;
    const scale = space === null ? 1 : FrameLocalSpace.scale(space).x;
    const reach = CanvasPointerReach.scale(pointerTypeRef.current);

    return reach / Math.max(zoom() * scale, 0.0001);
  }, []);

  const context = useCallback((): DrawingGestureContext | null => {
    const { drawing } = depsRef.current;
    const session = drawing.session;

    if (session === null) {
      return null;
    }

    return {
      drawing,
      session,
      pixel: pixel(),
      hitQuery: () => ({ root: session.root, base: session.base, locked: session.locked, tolerance: DRAWING_HANDLE_STYLE.pickSlackPx * pixel() }),
      frame: FrameLocalSpace.viewBoxRect(depsRef.current.space),
    };
  }, [pixel]);

  const resolveCursor = useCallback((): string => {
    const gestureContext = context();
    const { space } = depsRef.current;
    const point = lastPointRef.current;

    if (gestureContext !== null && space !== null) {
      cursorStyleRef.current = DrawingCursorResolver.resolve(gestureContext, point !== null && FrameLocalSpace.containsLocalPoint(space, point) ? point : null);
    }

    return cursorStyleRef.current;
  }, [context]);

  const hoverOutline = useCallback((point: Point | null): DrawingGesturePaint["outlines"] => {
    const { drawing } = depsRef.current;
    const gestureContext = context();

    if (point === null || gestureContext === null || drawing.tool !== "node") {
      return undefined;
    }

    const target = DrawingNodeTargets.of(gestureContext.session, drawing.selection);
    const reach = DRAWING_HANDLE_STYLE.hitRadiusPx * gestureContext.pixel;
    const onNode = target !== null && DrawingNodeTargets.nodeAt(target, point, reach) !== null;
    const outline = target === null || onNode ? null : DrawingNodeTargets.hoverOutline(target, point, DRAWING_HANDLE_STYLE.pickSlackPx * gestureContext.pixel);

    return outline === null ? undefined : [outline];
  }, [context]);

  const moveCursor = useCallback((point: Point | null): void => {
    const { drawing } = depsRef.current;

    if (penErasingRef.current && point !== null) {
      cursorRef.current = { center: point, radius: drawing.eraserWidth / 2, erasing: true };

      return;
    }

    const ringed = point !== null && ["pen", "brush", "marker", "airbrush", "eraser"].includes(drawing.tool);
    cursorRef.current = ringed && point !== null ? { center: point, radius: drawing.brush.width / 2, erasing: drawing.tool === "eraser" } : null;
  }, []);

  const startGesture = useCallback((event: CanvasPointerEvent, point: Point): boolean => {
    const { drawing, space, onPlaceText } = depsRef.current;
    const gestureContext = context();

    if (gestureContext === null || space === null) {
      return false;
    }

    if (PAINTING_TOOLS.has(drawing.tool) && !FrameLocalSpace.containsLocalPoint(space, point)) {
      return false;
    }

    const modifiers = DrawingCanvasClicks.modifiers(event);

    switch (drawing.tool) {
      case "text":
        onPlaceText({ local: point, clientX: event.clientX, clientY: event.clientY });

        return true;

      case "dropper":
      case "fill":
        DrawingCanvasClicks.pick(gestureContext, point, modifiers);

        return true;

      case "bezier":
        if (!bezierRef.current.press(drawing, point, { pixel: gestureContext.pixel, modifiers })) {
          pointerRef.current = event.pointerId;
          CanvasPointerCapture.capture(event);
        }

        return true;

      default:
        gestureRef.current = DrawingCanvasClicks.gestureFor(gestureContext, point, modifiers);
        pointerRef.current = event.pointerId;
        CanvasPointerCapture.capture(event);

        return true;
    }
  }, [context]);

  const startPenEraser = useCallback((event: CanvasPointerEvent, point: Point): boolean => {
    const { drawing, space } = depsRef.current;
    const gestureContext = context();

    if (gestureContext === null || space === null || !FrameLocalSpace.containsLocalPoint(space, point)) {
      return false;
    }

    penErasingRef.current = true;
    gestureRef.current = new DrawingEraseGesture(gestureContext, point, drawing.eraserWidth);
    pointerRef.current = event.pointerId;
    CanvasPointerCapture.capture(event);

    return true;
  }, [context]);

  const handlePointerDown = useCallback((event: CanvasPointerEvent): boolean => {
    const { drawing, spaceHeldRef, requestRender } = depsRef.current;
    const penEraser = DrawingPointerInput.isPenEraser(event);
    const wantsPan = (event.button !== 0 && !penEraser) || spaceHeldRef.current || drawing.handActive;

    if (!drawing.active || wantsPan) {
      return false;
    }

    pointerTypeRef.current = event.pointerType;
    const point = toLocal(event.clientX, event.clientY);

    const started = point !== null && (penEraser ? startPenEraser(event, point) : startGesture(event, point));

    if (point === null || !started) {
      return false;
    }

    moveCursor(point);
    event.preventDefault();
    requestRender();

    return true;
  }, [moveCursor, startGesture, startPenEraser, toLocal]);

  const handlePointerMove = useCallback((event: CanvasPointerEvent): boolean => {
    const { drawing, requestRender } = depsRef.current;

    if (!drawing.active || drawing.handActive) {
      if (cursorRef.current !== null) {
        cursorRef.current = null;
        requestRender();
      }

      return false;
    }

    const point = toLocal(event.clientX, event.clientY);
    const modifiers: DrawingModifiers = DrawingCanvasClicks.modifiers(event);
    pointerTypeRef.current = event.pointerType;
    moveCursor(point);
    bezierRef.current.hover(point, modifiers);
    lastPointRef.current = point;

    if (gestureRef.current === null) {
      resolveCursor();
      hoverRef.current = hoverOutline(point);
    }

    if (pointerRef.current !== event.pointerId || point === null) {
      requestRender();

      return bezierRef.current.isDrawing;
    }

    for (const sample of DrawingPointerInput.samples(event)) {
      const local = toLocal(sample.clientX, sample.clientY);

      if (local !== null) {
        gestureRef.current?.move(local, modifiers);
        bezierRef.current.drag(local, modifiers);
      }
    }

    requestRender();

    return true;
  }, [hoverOutline, moveCursor, resolveCursor, toLocal]);

  const finish = useCallback((event: CanvasPointerEvent, commit: boolean): boolean => {
    const { requestRender } = depsRef.current;

    if (pointerRef.current !== event.pointerId) {
      return false;
    }

    pointerRef.current = null;
    penErasingRef.current = false;
    const gesture = gestureRef.current;
    gestureRef.current = null;
    gesture?.end(commit);
    bezierRef.current.release();
    requestRender();

    return true;
  }, []);

  const cancelGesture = useCallback((): void => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    pointerRef.current = null;
    penErasingRef.current = false;
    gesture?.end(false);
    bezierRef.current.release();
    depsRef.current.requestRender();
  }, []);

  const handleDoubleClick = useCallback((event: { readonly clientX: number; readonly clientY: number }): boolean => {
    const { drawing, requestRender } = depsRef.current;
    const gestureContext = context();
    const point = toLocal(event.clientX, event.clientY);

    if (!drawing.active || gestureContext === null || point === null) {
      return false;
    }

    if (drawing.tool === "bezier" && bezierRef.current.isDrawing) {
      bezierRef.current.finish(drawing, false);
      requestRender();

      return true;
    }

    if (drawing.tool === "node") {
      return DrawingCanvasClicks.insertNode(gestureContext, point);
    }

    return DrawingCanvasClicks.enterNodes(gestureContext, point);
  }, [context, toLocal]);

  const handlePointerLeave = useCallback((): void => {
    if (cursorRef.current === null) {
      return;
    }

    cursorRef.current = null;
    bezierRef.current.hover(null);
    depsRef.current.requestRender();
  }, []);

  const { tool, active } = deps.drawing;

  useEffect(() => {
    if (tool !== "bezier" || !active) {
      bezierRef.current.reset();
    }
  }, [active, tool]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const { drawing, requestRender } = depsRef.current;

      const repeatsAllowed = DRAWING_ARROW_KEYS[event.key] !== undefined;

      if (!drawing.active || (event.repeat && !repeatsAllowed) || CanvasKeyTargets.isTyping(event.target)) {
        return;
      }

      if (DrawingKeyCommands.handle(event, { drawing, bezier: bezierRef.current })) {
        event.preventDefault();
        requestRender();

        return;
      }

      const modified = event.ctrlKey || event.metaKey || event.altKey;

      if (modified) {
        return;
      }

      DrawingKeyCommands.toolKey(event, drawing);
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return {
    handlePointerDown,
    handlePointerMove,
    handlePointerUp: (event: CanvasPointerEvent) => finish(event, true),
    handlePointerCancel: (event: CanvasPointerEvent) => finish(event, false),
    handlePointerLeave,
    handleDoubleClick,
    cancelGesture,
    cursor: (): DrawingCursor | null => cursorRef.current,
    cursorStyle: (): string => cursorStyleRef.current,
    refreshCursor: resolveCursor,
    gesturePaint: (): DrawingGesturePaint => {
      const bezier = bezierRef.current.paint();
      const hover = gestureRef.current === null ? hoverRef.current ?? [] : [];

      return { ...bezier, outlines: [...(bezier.outlines ?? []), ...hover], ...(gestureRef.current?.paint() ?? {}) };
    },
  };
}
