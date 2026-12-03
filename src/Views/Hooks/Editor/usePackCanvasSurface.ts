import { useCallback, useEffect, useRef, useState } from "react";

import type { CameraViewportSize } from "../../Models/Editor/Preview/Types/CameraViewportSize";
import { CanvasBackingStore } from "../../Models/Editor/Workspace/Canvas/CanvasBackingStore";

export type PackCanvasPaint = (context: CanvasRenderingContext2D, size: CameraViewportSize) => void;

export function usePackCanvasSurface(paint: PackCanvasPaint)
{
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sizeRef = useRef<CameraViewportSize>({ width: 0, height: 0 });
  const dprRef = useRef(1);
  const [viewportSize, setViewportSize] = useState<CameraViewportSize>({ width: 0, height: 0 });
  const paintRef = useRef(paint);
  paintRef.current = paint;
  const rafRef = useRef(0);

  const paintNow = useCallback((): void => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d") ?? null;
    const size = sizeRef.current;

    if (canvas === null || context === null) {
      return;
    }

    const dpr = dprRef.current;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintRef.current(context, size);
  }, []);

  const requestRender = useCallback((): void => {
    if (rafRef.current !== 0) {
      return;
    }

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      paintNow();
    });
  }, [paintNow]);

  useEffect(() => () => {
    if (rafRef.current !== 0) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  useEffect(() => {
    const element = viewportRef.current;
    const canvas = canvasRef.current;

    if (element === null || canvas === null || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      if (entry === undefined) {
        return;
      }

      const next = { width: Math.max(0, Math.round(entry.contentRect.width)), height: Math.max(0, Math.round(entry.contentRect.height)) };
      const dpr = window.devicePixelRatio || 1;

      if (dpr !== dprRef.current || CanvasBackingStore.needsResize(canvas, next, dpr)) {
        CanvasBackingStore.resize(canvas, next, dpr);
        dprRef.current = dpr;
      }

      sizeRef.current = next;
      paintNow();
      setViewportSize((current) => current.width === next.width && current.height === next.height ? current : next);
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [paintNow]);

  return { viewportRef, canvasRef, viewportSize, requestRender };
}
