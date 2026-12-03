import { CANVAS_OVERLAY_PALETTE } from "./Config/CanvasOverlayPalette";
import { LAYER_OUTLINE_CONFIG } from "./Config/LayerOutlineConfig";
import type { CanvasOutlines } from "./Interfaces/CanvasOutlines";
import type { LayerContourPart } from "./Interfaces/LayerContourPart";

export class CanvasOutlineRenderer
{
  private static readonly scratches = new WeakMap<object, HTMLCanvasElement>();

  static render(context: CanvasRenderingContext2D, outlines: CanvasOutlines, zoom: number): void
  {
    const scale = 1 / Math.max(zoom, 0.001);

    if (outlines.hover !== null) {
      CanvasOutlineRenderer.traceOuterEdge(context, outlines.hover, { color: CANVAS_OVERLAY_PALETTE.hoverBlue, width: LAYER_OUTLINE_CONFIG.hoverWidth * scale });
    }

    if (outlines.selection !== null) {
      CanvasOutlineRenderer.traceOuterEdge(context, outlines.selection, { color: CANVAS_OVERLAY_PALETTE.selectionBlue, width: LAYER_OUTLINE_CONFIG.selectionWidth * scale });
    }
  }

  private static traceOuterEdge(context: CanvasRenderingContext2D, parts: readonly LayerContourPart[], band: { readonly color: string; readonly width: number }): void
  {
    const scratch = CanvasOutlineRenderer.scratchFor(context);
    const layer = scratch?.getContext("2d") ?? null;

    if (scratch === null || layer === null) {
      return;
    }

    layer.setTransform(1, 0, 0, 1, 0, 0);
    layer.clearRect(0, 0, scratch.width, scratch.height);
    layer.setTransform(context.getTransform());
    layer.lineJoin = "round";
    layer.lineCap = "round";
    layer.fillStyle = band.color;
    layer.strokeStyle = band.color;

    layer.globalCompositeOperation = "source-over";
    CanvasOutlineRenderer.paintSilhouette(layer, parts, band.width * 2);
    layer.globalCompositeOperation = "destination-out";
    CanvasOutlineRenderer.paintSilhouette(layer, parts, 0);
    layer.globalCompositeOperation = "source-over";

    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(scratch, 0, 0);
    context.restore();
  }

  private static paintSilhouette(layer: CanvasRenderingContext2D, parts: readonly LayerContourPart[], grow: number): void
  {
    for (const part of parts) {
      layer.save();
      CanvasOutlineRenderer.clipTo(layer, part.clips);
      CanvasOutlineRenderer.paintPart(layer, part, grow);
      layer.restore();

      if (grow > 0 && part.filled) {
        CanvasOutlineRenderer.bandWindowEdges(layer, part, grow);
      }
    }
  }

  private static paintPart(layer: CanvasRenderingContext2D, part: LayerContourPart, grow: number): void
  {
    if (part.filled) {
      layer.fill(part.path);
    }

    const width = part.strokeWidth + grow;

    if (width > 0) {
      layer.lineWidth = width;
      layer.stroke(part.path);
    }
  }

  private static bandWindowEdges(layer: CanvasRenderingContext2D, part: LayerContourPart, grow: number): void
  {
    for (const [index, window] of part.clips.entries()) {
      layer.save();
      layer.clip(part.path);
      CanvasOutlineRenderer.clipTo(layer, part.clips.filter((_, other) => other !== index));
      layer.lineWidth = grow;
      layer.stroke(window);
      layer.restore();
    }
  }

  private static clipTo(layer: CanvasRenderingContext2D, clips: readonly Path2D[]): void
  {
    for (const clip of clips) {
      layer.clip(clip);
    }
  }

  private static scratchFor(context: CanvasRenderingContext2D): HTMLCanvasElement | null
  {
    if (typeof document === "undefined") {
      return null;
    }

    const target = context.canvas;
    let scratch = CanvasOutlineRenderer.scratches.get(target);

    if (scratch === undefined) {
      scratch = document.createElement("canvas");
      CanvasOutlineRenderer.scratches.set(target, scratch);
    }

    if (scratch.width !== target.width || scratch.height !== target.height) {
      scratch.width = target.width;
      scratch.height = target.height;
    }

    return scratch;
  }
}
