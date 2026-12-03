import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";

import type { ArtworkImageCache } from "../../Workspace/Canvas/ArtworkImageCache";
import { FrameLocalSpace } from "../../Workspace/Canvas/FrameLocalSpace";
import { DRAWING_HANDLE_STYLE } from "../Config/DrawingHandleStyle";
import type { DrawingOverlay } from "../Interfaces/DrawingOverlay";
import { DrawingSelectionHandles } from "./DrawingSelectionHandles";
import { DrawingStrokeRenderer } from "./DrawingStrokeRenderer";

export class DrawingOverlayRenderer
{
  static render(context: CanvasRenderingContext2D, input: { readonly overlay: DrawingOverlay; readonly images: ArtworkImageCache; readonly onImageReady: () => void; readonly zoom: number }): void
  {
    const { overlay } = input;
    const scale = FrameLocalSpace.scale(overlay.space);
    const screenScale = input.zoom * Math.max(scale.x, 0.001);
    const pixel = 1 / screenScale;

    context.save();
    context.beginPath();
    context.rect(overlay.rect.x, overlay.rect.y, overlay.rect.width, overlay.rect.height);
    context.clip();
    DrawingOverlayRenderer.toLocal(context, overlay);
    DrawingOverlayRenderer.paintLayer(context, input);

    if (overlay.gesture.live !== undefined) {
      DrawingStrokeRenderer.paint(context, overlay.gesture.live);
    }

    DrawingOverlayRenderer.paintTrail(context, overlay, pixel);
    context.restore();

    context.save();
    DrawingOverlayRenderer.toLocal(context, overlay);
    DrawingOverlayRenderer.paintOutlines(context, overlay, pixel);
    DrawingOverlayRenderer.paintGuides(context, overlay, pixel);
    DrawingOverlayRenderer.paintSelection(context, overlay, pixel);
    DrawingOverlayRenderer.paintNodes(context, overlay, pixel);
    DrawingOverlayRenderer.paintMarquee(context, overlay.gesture.marquee, pixel);
    DrawingStrokeRenderer.paintCursor(context, overlay.cursor, screenScale);
    context.restore();
  }

  private static toLocal(context: CanvasRenderingContext2D, overlay: DrawingOverlay): void
  {
    const scale = FrameLocalSpace.scale(overlay.space);
    context.translate(overlay.rect.x, overlay.rect.y);
    context.scale(scale.x, scale.y);
    context.translate(-overlay.space.viewBox.minX, -overlay.space.viewBox.minY);
  }

  private static paintLayer(context: CanvasRenderingContext2D, input: { readonly overlay: DrawingOverlay; readonly images: ArtworkImageCache; readonly onImageReady: () => void }): void
  {
    const { overlay, images, onImageReady } = input;
    const drag = overlay.gesture.drag;
    const still = drag === undefined || overlay.split === null ? null : images.get(overlay.split.still, onImageReady);
    const moving = drag === undefined || overlay.split === null ? null : images.get(overlay.split.moving, onImageReady);

    if (drag !== undefined && still !== null && moving !== null) {
      DrawingOverlayRenderer.drawImage(context, overlay, still);
      context.save();
      DrawingOverlayRenderer.transform(context, drag.matrix);
      DrawingOverlayRenderer.drawImage(context, overlay, moving);
      context.restore();

      return;
    }

    const image = overlay.layerMarkup === null ? null : images.getLatest(`${overlay.frameId}:drawing-layer`, overlay.layerMarkup, onImageReady);

    if (image !== null) {
      DrawingOverlayRenderer.drawImage(context, overlay, image);
    }
  }

  private static drawImage(context: CanvasRenderingContext2D, overlay: DrawingOverlay, image: HTMLImageElement): void
  {
    const { minX, minY, width, height } = overlay.space.viewBox;
    context.drawImage(image, minX, minY, width, height);
  }

  private static paintOutlines(context: CanvasRenderingContext2D, overlay: DrawingOverlay, pixel: number): void
  {
    for (const outline of overlay.gesture.outlines ?? []) {
      context.save();
      DrawingOverlayRenderer.transform(context, outline.matrix);
      context.strokeStyle = DRAWING_HANDLE_STYLE.preview;
      context.lineWidth = (outline.emphasis === true ? DRAWING_HANDLE_STYLE.emphasisWidthPx : DRAWING_HANDLE_STYLE.lineWidthPx) * pixel;
      context.setLineDash([]);
      context.stroke(new Path2D(outline.d));
      context.restore();
    }
  }

  private static paintGuides(context: CanvasRenderingContext2D, overlay: DrawingOverlay, pixel: number): void
  {
    const guides = overlay.gesture.guides ?? [];

    if (guides.length === 0) {
      return;
    }

    context.save();
    context.strokeStyle = DRAWING_HANDLE_STYLE.guide;
    context.lineWidth = DRAWING_HANDLE_STYLE.lineWidthPx * pixel;
    context.setLineDash([]);
    context.beginPath();

    for (const guide of guides) {
      context.moveTo(guide.from.x, guide.from.y);
      context.lineTo(guide.to.x, guide.to.y);
    }

    context.stroke();
    context.restore();
  }

  private static paintTrail(context: CanvasRenderingContext2D, overlay: DrawingOverlay, pixel: number): void
  {
    const trail = overlay.gesture.trail;
    const [first, ...rest] = trail?.points ?? [];

    if (trail === undefined || first === undefined) {
      return;
    }

    context.save();
    context.strokeStyle = DRAWING_HANDLE_STYLE.accentSoft;
    context.lineWidth = Math.max(trail.radius * 2, pixel);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(first.x, first.y);

    for (const point of rest.length === 0 ? [first] : rest) {
      context.lineTo(point.x, point.y);
    }

    context.stroke();
    context.restore();
  }

  private static paintSelection(context: CanvasRenderingContext2D, overlay: DrawingOverlay, pixel: number): void
  {
    const selection = overlay.selection;

    if (selection === null) {
      return;
    }

    context.save();
    const drag = overlay.gesture.drag;

    if (drag !== undefined) {
      DrawingOverlayRenderer.transform(context, drag.matrix);
    }

    context.strokeStyle = DRAWING_HANDLE_STYLE.accent;
    context.lineWidth = DRAWING_HANDLE_STYLE.lineWidthPx * pixel;
    context.setLineDash([4 * pixel, 3 * pixel]);
    context.strokeRect(selection.bounds.x, selection.bounds.y, selection.bounds.width, selection.bounds.height);
    context.setLineDash([]);

    if (selection.handles && drag === undefined) {
      for (const [handle, position] of DrawingSelectionHandles.positions(selection.bounds, pixel)) {
        DrawingOverlayRenderer.square(context, position, DRAWING_HANDLE_STYLE.handleSizePx * pixel, handle === "rotate");
      }
    }

    context.restore();
  }

  private static paintNodes(context: CanvasRenderingContext2D, overlay: DrawingOverlay, pixel: number): void
  {
    const nodes = overlay.nodes;

    if (nodes === null) {
      return;
    }

    const { target, selected } = nodes;
    const map = (point: Point): Point => AffineMatrix.transformPoint(target.toFrame, point);
    context.save();
    context.lineWidth = DRAWING_HANDLE_STYLE.lineWidthPx * pixel;
    context.strokeStyle = DRAWING_HANDLE_STYLE.accent;

    for (const [contourIndex, contour] of target.contours.entries()) {
      for (const [nodeIndex, node] of contour.nodes.entries()) {
        const isSelected = selected.some((ref) => ref.contour === contourIndex && ref.node === nodeIndex);
        const anchor = map(node.point);

        if (isSelected) {
          for (const handle of [node.in, node.out]) {
            if (handle !== null) {
              DrawingOverlayRenderer.handleLine(context, anchor, map(handle), DRAWING_HANDLE_STYLE.handleDotPx * pixel);
            }
          }
        }

        context.fillStyle = isSelected ? DRAWING_HANDLE_STYLE.selectedNode : DRAWING_HANDLE_STYLE.node;
        DrawingOverlayRenderer.node(context, anchor, DRAWING_HANDLE_STYLE.nodeSizePx * pixel, node.type !== "cusp");
      }
    }

    context.restore();
  }

  private static paintMarquee(context: CanvasRenderingContext2D, marquee: Rect | undefined, pixel: number): void
  {
    if (marquee === undefined) {
      return;
    }

    context.save();
    context.fillStyle = DRAWING_HANDLE_STYLE.accentSoft;
    context.strokeStyle = DRAWING_HANDLE_STYLE.accent;
    context.lineWidth = DRAWING_HANDLE_STYLE.lineWidthPx * pixel;
    context.fillRect(marquee.x, marquee.y, marquee.width, marquee.height);
    context.strokeRect(marquee.x, marquee.y, marquee.width, marquee.height);
    context.restore();
  }

  private static handleLine(context: CanvasRenderingContext2D, anchor: Point, handle: Point, dot: number): void
  {
    context.beginPath();
    context.moveTo(anchor.x, anchor.y);
    context.lineTo(handle.x, handle.y);
    context.stroke();
    context.beginPath();
    context.arc(handle.x, handle.y, dot / 2, 0, Math.PI * 2);
    context.fillStyle = DRAWING_HANDLE_STYLE.accent;
    context.fill();
  }

  private static node(context: CanvasRenderingContext2D, center: Point, size: number, round: boolean): void
  {
    context.beginPath();

    if (round) {
      context.arc(center.x, center.y, size / 2, 0, Math.PI * 2);
    } else {
      context.rect(center.x - size / 2, center.y - size / 2, size, size);
    }

    context.fill();
    context.stroke();
  }

  private static square(context: CanvasRenderingContext2D, center: Point, size: number, round: boolean): void
  {
    context.fillStyle = DRAWING_HANDLE_STYLE.node;
    DrawingOverlayRenderer.node(context, center, size, round);
  }

  private static transform(context: CanvasRenderingContext2D, matrix: Matrix2D): void
  {
    context.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  }
}
