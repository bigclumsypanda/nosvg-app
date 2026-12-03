import type { CameraState } from "@/Domain/Geometry/Interfaces/CameraState";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import { HANDLE_EDGES } from "./Config/CanvasOverlayHandlesConfig";
import { CANVAS_OVERLAY_PALETTE } from "./Config/CanvasOverlayPalette";
import { CANVAS_RENDER_CONFIG } from "./Config/CanvasRenderConfig";
import type { CanvasScene } from "./Interfaces/CanvasScene";
import type { SnapGuide } from "./Interfaces/SnapGuide";
import { PackCanvasHitTest } from "./PackCanvasHitTest";

export class CanvasOverlayRenderer
{
  static render(context: CanvasRenderingContext2D, scene: CanvasScene): void
  {
    if (scene.hover !== null) {
      CanvasOverlayRenderer.strokeBox(context, CanvasOverlayRenderer.toScreen(scene.hover, scene.camera), { color: CANVAS_OVERLAY_PALETTE.hoverBlue, width: 1 });
    }

    CanvasOverlayRenderer.drawGuides(context, scene.guides, scene.camera);

    if (scene.selection === null) {
      return;
    }

    const box = CanvasOverlayRenderer.toScreen(scene.selection.rect, scene.camera);

    if (scene.selection.kind === "layers" && scene.rotation !== null) {
      CanvasOverlayRenderer.drawRotation(context, box, scene);

      return;
    }

    if (scene.selection.kind === "layers" && scene.selection.outlined !== true) {
      CanvasOverlayRenderer.strokeBox(context, box, { color: CANVAS_OVERLAY_PALETTE.selectionBlue, width: 1 });
    }

    if (scene.selection.handles) {
      CanvasOverlayRenderer.drawHandles(context, box);
    }

    CanvasOverlayRenderer.drawSizeBadge(context, box, scene.selection.rect);
  }

  private static toScreen(rect: FrameRect, camera: CameraState): FrameRect
  {
    return {
      x: rect.x * camera.zoom + camera.pan.x,
      y: rect.y * camera.zoom + camera.pan.y,
      width: rect.width * camera.zoom,
      height: rect.height * camera.zoom,
    };
  }

  private static strokeBox(context: CanvasRenderingContext2D, box: FrameRect, stroke: { readonly color: string; readonly width: number }): void
  {
    context.save();
    context.strokeStyle = stroke.color;
    context.lineWidth = stroke.width;
    context.strokeRect(Math.round(box.x) + 0.5, Math.round(box.y) + 0.5, Math.round(box.width), Math.round(box.height));
    context.restore();
  }

  private static drawHandles(context: CanvasRenderingContext2D, box: FrameRect): void
  {
    const size = CANVAS_RENDER_CONFIG.handleSize;

    context.save();
    context.fillStyle = CANVAS_OVERLAY_PALETTE.handleFill;
    context.strokeStyle = CANVAS_OVERLAY_PALETTE.selectionBlue;
    context.lineWidth = 1;

    for (const edge of HANDLE_EDGES) {
      const anchor = PackCanvasHitTest.edgeAnchor(edge, box);
      const x = Math.round(anchor.x - size / 2) + 0.5;
      const y = Math.round(anchor.y - size / 2) + 0.5;
      context.fillRect(x, y, size, size);
      context.strokeRect(x, y, size, size);
    }

    context.restore();
  }

  private static drawRotation(context: CanvasRenderingContext2D, box: FrameRect, scene: CanvasScene): void
  {
    const rotation = scene.rotation;

    if (rotation === null) {
      return;
    }

    const pivot = { x: rotation.pivot.x * scene.camera.zoom + scene.camera.pan.x, y: rotation.pivot.y * scene.camera.zoom + scene.camera.pan.y };
    const config = CANVAS_RENDER_CONFIG;

    context.save();
    context.translate(pivot.x, pivot.y);
    context.rotate((rotation.degrees * Math.PI) / 180);
    context.translate(-pivot.x, -pivot.y);
    CanvasOverlayRenderer.strokeBox(context, box, { color: CANVAS_OVERLAY_PALETTE.selectionBlue, width: 1 });
    context.restore();

    context.save();
    context.fillStyle = CANVAS_OVERLAY_PALETTE.selectionBlue;
    context.beginPath();
    context.arc(pivot.x, pivot.y, config.handleSize / 2, 0, Math.PI * 2);
    context.fill();
    context.font = config.badgeFont;
    const text = `${CanvasOverlayRenderer.formatNumber(rotation.degrees)}°`;
    const width = context.measureText(text).width + config.badgePaddingX * 2;

    CanvasOverlayRenderer.pill(context, { x: pivot.x - width / 2, y: pivot.y + config.handleSize + config.badgeGap, width, height: config.badgeHeight }, {
      fill: CANVAS_OVERLAY_PALETTE.sizeBadge,
      text,
    });

    context.restore();
  }

  private static drawSizeBadge(context: CanvasRenderingContext2D, box: FrameRect, world: FrameRect): void
  {
    const config = CANVAS_RENDER_CONFIG;
    const text = `${CanvasOverlayRenderer.formatNumber(world.width)} × ${CanvasOverlayRenderer.formatNumber(world.height)}`;
    context.save();
    context.font = config.badgeFont;
    const width = context.measureText(text).width + config.badgePaddingX * 2;
    const x = box.x + box.width / 2 - width / 2;
    const y = box.y + box.height + config.badgeGap;
    CanvasOverlayRenderer.pill(context, { x, y, width, height: config.badgeHeight }, { fill: CANVAS_OVERLAY_PALETTE.sizeBadge, text });
    context.restore();
  }

  private static drawGuides(context: CanvasRenderingContext2D, guides: readonly SnapGuide[], camera: CameraState): void
  {
    if (guides.length === 0) {
      return;
    }

    context.save();
    context.strokeStyle = CANVAS_OVERLAY_PALETTE.snapGuide;
    context.lineWidth = 1;

    for (const guide of guides) {
      if (guide.kind === "align") {
        CanvasOverlayRenderer.drawAlignGuide(context, guide, camera);
      } else {
        CanvasOverlayRenderer.drawGapGuide(context, guide, camera);
      }
    }

    context.restore();
  }

  private static drawAlignGuide(context: CanvasRenderingContext2D, guide: Extract<SnapGuide, { kind: "align" }>, camera: CameraState): void
  {
    context.beginPath();

    if (guide.axis === "x") {
      const x = Math.round(guide.position * camera.zoom + camera.pan.x) + 0.5;
      context.moveTo(x, guide.from * camera.zoom + camera.pan.y);
      context.lineTo(x, guide.to * camera.zoom + camera.pan.y);
    } else {
      const y = Math.round(guide.position * camera.zoom + camera.pan.y) + 0.5;
      context.moveTo(guide.from * camera.zoom + camera.pan.x, y);
      context.lineTo(guide.to * camera.zoom + camera.pan.x, y);
    }

    context.stroke();
  }

  private static drawGapGuide(context: CanvasRenderingContext2D, guide: Extract<SnapGuide, { kind: "gap" }>, camera: CameraState): void
  {
    const tick = CANVAS_RENDER_CONFIG.gapTickPx;
    const isHorizontal = guide.axis === "x";
    const cross = Math.round(guide.cross * camera.zoom + (isHorizontal ? camera.pan.y : camera.pan.x)) + 0.5;
    const from = guide.from * camera.zoom + (isHorizontal ? camera.pan.x : camera.pan.y);
    const to = guide.to * camera.zoom + (isHorizontal ? camera.pan.x : camera.pan.y);

    context.beginPath();
    CanvasOverlayRenderer.segment(context, { isHorizontal, cross, from, to });
    CanvasOverlayRenderer.segment(context, { isHorizontal: !isHorizontal, cross: from, from: cross - tick, to: cross + tick });
    CanvasOverlayRenderer.segment(context, { isHorizontal: !isHorizontal, cross: to, from: cross - tick, to: cross + tick });
    context.stroke();

    const text = CanvasOverlayRenderer.formatNumber(guide.distance);
    context.font = CANVAS_RENDER_CONFIG.badgeFont;
    const width = context.measureText(text).width + CANVAS_RENDER_CONFIG.badgePaddingX * 2;
    const height = CANVAS_RENDER_CONFIG.badgeHeight;
    const middle = (from + to) / 2;
    const x = isHorizontal ? middle - width / 2 : cross + tick;
    const y = isHorizontal ? cross + tick : middle - height / 2;
    CanvasOverlayRenderer.pill(context, { x, y, width, height }, { fill: CANVAS_OVERLAY_PALETTE.snapGuide, text });
  }

  private static segment(context: CanvasRenderingContext2D, input: { readonly isHorizontal: boolean; readonly cross: number; readonly from: number; readonly to: number }): void
  {
    if (input.isHorizontal) {
      context.moveTo(input.from, input.cross);
      context.lineTo(input.to, input.cross);

      return;
    }

    context.moveTo(input.cross, input.from);
    context.lineTo(input.cross, input.to);
  }

  private static pill(context: CanvasRenderingContext2D, box: FrameRect, content: { readonly fill: string; readonly text: string }): void
  {
    context.fillStyle = content.fill;
    CanvasOverlayRenderer.fillRoundedRect(context, box, 3);
    context.fillStyle = CANVAS_OVERLAY_PALETTE.labelText;
    context.textBaseline = "middle";
    context.fillText(content.text, box.x + CANVAS_RENDER_CONFIG.badgePaddingX, box.y + box.height / 2 + 0.5);
  }

  // Manual rounded rect: CanvasRenderingContext2D.roundRect is missing on older WebKitGTK.
  static fillRoundedRect(context: CanvasRenderingContext2D, box: FrameRect, radius: number): void
  {
    const r = Math.min(radius, box.width / 2, box.height / 2);
    context.beginPath();
    context.moveTo(box.x + r, box.y);
    context.arcTo(box.x + box.width, box.y, box.x + box.width, box.y + box.height, r);
    context.arcTo(box.x + box.width, box.y + box.height, box.x, box.y + box.height, r);
    context.arcTo(box.x, box.y + box.height, box.x, box.y, r);
    context.arcTo(box.x, box.y, box.x + box.width, box.y, r);
    context.closePath();
    context.fill();
  }

  private static formatNumber(value: number): string
  {
    return String(Math.round(value * 10) / 10);
  }
}
