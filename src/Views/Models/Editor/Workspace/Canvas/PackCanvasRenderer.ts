import type { Point } from "@/Domain/Geometry/Interfaces/Point";
import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";
import { FrameRectGeometry } from "@/Domain/Project/Models/FrameRectGeometry";

import { DrawingOverlayRenderer } from "../../Drawing/Models/DrawingOverlayRenderer";
import { ArtworkImageCache } from "./ArtworkImageCache";
import { ArtworkRasterCache } from "./ArtworkRasterCache";
import { ArtworkRevealRenderer } from "./ArtworkRevealRenderer";
import { CanvasLabelWidths } from "./CanvasLabelWidths";
import { CanvasOutlineRenderer } from "./CanvasOutlineRenderer";
import { CanvasOverlayRenderer } from "./CanvasOverlayRenderer";
import { CanvasRulerRenderer } from "./CanvasRulerRenderer";
import { CANVAS_OVERLAY_PALETTE } from "./Config/CanvasOverlayPalette";
import { CANVAS_RENDER_CONFIG } from "./Config/CanvasRenderConfig";
import type { ArtworkRevealPaint } from "./Interfaces/ArtworkRevealPaint";
import type { CanvasFrameView } from "./Interfaces/CanvasFrameView";
import type { CanvasLabelHit } from "./Interfaces/CanvasLabelHit";
import type { CanvasScene } from "./Interfaces/CanvasScene";
import type { LayerDragOverlay } from "./Interfaces/LayerDragOverlay";

export class PackCanvasRenderer
{
  private static readonly checkerPatterns = new WeakMap<CanvasRenderingContext2D, CanvasPattern>();

  static render(
    context: CanvasRenderingContext2D,
    scene: CanvasScene,
    caches: { readonly images: ArtworkImageCache; readonly rasters: ArtworkRasterCache },
    onImageReady: () => void,
  ): readonly CanvasLabelHit[]
  {
    const { images, rasters } = caches;
    context.clearRect(0, 0, scene.width, scene.height);

    if (scene.width <= 0 || scene.height <= 0) {
      return [];
    }

    rasters.beginPaint();

    const viewport = PackCanvasRenderer.worldViewport(scene);
    const visibleFrames = scene.frames.filter((frame) => FrameRectGeometry.intersects(frame.rect, viewport));

    const density = scene.camera.zoom * (typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);

    context.save();
    context.translate(scene.camera.pan.x, scene.camera.pan.y);
    context.scale(scene.camera.zoom, scene.camera.zoom);

    for (const frame of visibleFrames) {
      PackCanvasRenderer.drawFrameBody(context, frame, scene.camera.zoom);

      PackCanvasRenderer.drawArtwork(context, {
        frame,
        drag: scene.layerDrag?.frameId === frame.id ? scene.layerDrag : null,
        rasters,
        onImageReady,
        reveals: scene.reveals.get(frame.id) ?? [],
        zoom: scene.camera.zoom,
        density,
        viewportCenter: { x: viewport.x + viewport.width / 2, y: viewport.y + viewport.height / 2 },
      });
    }

    if (scene.drawing !== null) {
      DrawingOverlayRenderer.render(context, { overlay: scene.drawing, images, onImageReady, zoom: scene.camera.zoom });
    }

    CanvasOutlineRenderer.render(context, scene.outlines, scene.camera.zoom);
    context.restore();

    const labels = scene.frames.flatMap((frame) => PackCanvasRenderer.drawLabel(context, frame, scene));
    CanvasOverlayRenderer.render(context, scene);
    CanvasRulerRenderer.render(context, scene);

    return labels;
  }

  private static worldViewport(scene: CanvasScene): FrameRect
  {
    const { camera } = scene;

    return {
      x: -camera.pan.x / camera.zoom,
      y: -camera.pan.y / camera.zoom,
      width: scene.width / camera.zoom,
      height: scene.height / camera.zoom,
    };
  }

  private static drawFrameBody(context: CanvasRenderingContext2D, frame: CanvasFrameView, zoom: number): void
  {
    const { x, y, width, height } = frame.rect;

    PackCanvasRenderer.fillBackground(context, frame, frame.rect);
    context.lineWidth = (frame.active ? 1.5 : 1) / Math.max(zoom, 0.001);
    context.strokeStyle = frame.active ? CANVAS_OVERLAY_PALETTE.selectionBlue : CANVAS_OVERLAY_PALETTE.inactiveBorder;
    context.strokeRect(x, y, width, height);
  }

  private static fillBackground(context: CanvasRenderingContext2D, frame: CanvasFrameView, rect: FrameRect): void
  {
    context.fillStyle = frame.background.mode === "solid" ? frame.background.color : PackCanvasRenderer.checker(context, frame.rect.x, frame.rect.y);
    context.fillRect(rect.x, rect.y, rect.width, rect.height);
  }

  private static checker(context: CanvasRenderingContext2D, originX: number, originY: number): CanvasPattern | string
  {
    let pattern = PackCanvasRenderer.checkerPatterns.get(context);

    if (pattern === undefined) {
      const created = PackCanvasRenderer.createChecker(context);

      if (created === null) {
        return CANVAS_OVERLAY_PALETTE.checkerLight;
      }

      pattern = created;
      PackCanvasRenderer.checkerPatterns.set(context, pattern);
    }

    pattern.setTransform(new DOMMatrix([1, 0, 0, 1, originX, originY]));

    return pattern;
  }

  private static createChecker(context: CanvasRenderingContext2D): CanvasPattern | null
  {
    if (typeof document === "undefined" || typeof DOMMatrix === "undefined") {
      return null;
    }

    const cell = CANVAS_RENDER_CONFIG.checkerCellWorldPx;
    const tile = document.createElement("canvas");
    tile.width = cell * 2;
    tile.height = cell * 2;
    const tileContext = tile.getContext("2d");

    if (tileContext === null) {
      return null;
    }

    tileContext.fillStyle = CANVAS_OVERLAY_PALETTE.checkerLight;
    tileContext.fillRect(0, 0, cell * 2, cell * 2);
    tileContext.fillStyle = CANVAS_OVERLAY_PALETTE.checkerDark;
    tileContext.fillRect(cell, 0, cell, cell);
    tileContext.fillRect(0, cell, cell, cell);

    return context.createPattern(tile, "repeat");
  }

  private static drawArtwork(context: CanvasRenderingContext2D, input: {
    readonly frame: CanvasFrameView;
    readonly drag: LayerDragOverlay | null;
    readonly rasters: ArtworkRasterCache;
    readonly onImageReady: () => void;
    readonly reveals: readonly ArtworkRevealPaint[];
    readonly zoom: number;
    readonly density: number;
    readonly viewportCenter: Point;
  }): void
  {
    const { frame, drag, onImageReady } = input;
    const { x, y, width, height } = frame.rect;

    const raster = (markup: string, slot: string | null): CanvasImageSource | null =>
      input.rasters.resolve({
        markup,
        slot,
        width,
        height,
        density: input.density,
        priority: PackCanvasRenderer.distanceToCenter(frame.rect, input.viewportCenter),
      }, onImageReady);

    const base = drag === null ? null : raster(drag.without, null);
    const moving = drag === null ? null : raster(drag.only, null);
    const committed = raster(frame.artwork, frame.id);

    context.save();
    context.beginPath();
    context.rect(x, y, width, height);
    context.clip();
    context.globalAlpha = frame.opacity ?? 1;

    if (drag === null || base === null || moving === null) {
      PackCanvasRenderer.drawImage(context, committed, frame);

      ArtworkRevealRenderer.render(context, {
        frame,
        reveals: input.reveals,
        zoom: input.zoom,
        fillBackground: (rect) => PackCanvasRenderer.fillBackground(context, frame, rect),
      });

      context.restore();

      return;
    }

    PackCanvasRenderer.drawImage(context, base, frame);
    context.transform(drag.matrix.a, drag.matrix.b, drag.matrix.c, drag.matrix.d, drag.matrix.e, drag.matrix.f);
    PackCanvasRenderer.drawImage(context, moving, frame);
    context.restore();
  }

  private static distanceToCenter(rect: FrameRect, center: Point): number
  {
    const dx = rect.x + rect.width / 2 - center.x;
    const dy = rect.y + rect.height / 2 - center.y;

    return dx * dx + dy * dy;
  }

  private static drawImage(context: CanvasRenderingContext2D, image: CanvasImageSource | null, frame: CanvasFrameView): void
  {
    if (image !== null) {
      context.drawImage(image, frame.rect.x, frame.rect.y, frame.rect.width, frame.rect.height);
    }
  }

  private static drawLabel(context: CanvasRenderingContext2D, frame: CanvasFrameView, scene: CanvasScene): readonly CanvasLabelHit[]
  {
    const config = CANVAS_RENDER_CONFIG;
    const { camera } = scene;
    const x = frame.rect.x * camera.zoom + camera.pan.x;
    const y = frame.rect.y * camera.zoom + camera.pan.y - config.labelHeight - config.labelGap;
    const width = CanvasLabelWidths.of(context, frame.name) + config.labelPaddingX * 2;
    const offScreen = x > scene.width || x + width < 0 || y > scene.height || y + config.labelHeight < 0;

    if (offScreen) {
      return [];
    }

    context.font = config.labelFont;
    context.fillStyle = frame.active ? CANVAS_OVERLAY_PALETTE.activeLabelPill : CANVAS_OVERLAY_PALETTE.labelPill;
    CanvasOverlayRenderer.fillRoundedRect(context, { x, y, width, height: config.labelHeight }, config.labelRadius);
    context.fillStyle = CANVAS_OVERLAY_PALETTE.labelText;
    context.textBaseline = "middle";
    context.fillText(frame.name, x + config.labelPaddingX, y + config.labelHeight / 2 + 0.5);

    return [{ frameId: frame.id, x, y, width, height: config.labelHeight }];
  }
}
