import type { FrameRect } from "@/Domain/Project/Interfaces/FrameRect";

import { CanvasPill } from "./CanvasPill";
import { CANVAS_MEASURE_CONFIG } from "./Config/CanvasMeasureConfig";
import { CANVAS_OVERLAY_PALETTE } from "./Config/CanvasOverlayPalette";
import { FrameLocalSpace } from "./FrameLocalSpace";
import type { CanvasMeasure } from "./Interfaces/CanvasMeasure";
import type { CanvasScene } from "./Interfaces/CanvasScene";
import type { RulerAxis } from "./Interfaces/RulerAxis";
import { RulerTicks } from "./RulerTicks";

export class CanvasRulerRenderer
{
  static render(context: CanvasRenderingContext2D, scene: CanvasScene): void
  {
    const measure = scene.measure;

    if (measure === null) {
      return;
    }

    const axes = CanvasRulerRenderer.axes(measure, scene);

    context.save();
    context.font = CANVAS_MEASURE_CONFIG.rulerFont;
    CanvasRulerRenderer.drawBars(context, scene);

    if (measure.target !== null) {
      CanvasRulerRenderer.drawSpan(context, CanvasRulerRenderer.screenSpan(measure.target, scene));
    }

    CanvasRulerRenderer.drawHorizontalTicks(context, axes.horizontal);
    CanvasRulerRenderer.drawVerticalTicks(context, axes.vertical);

    if (measure.target !== null) {
      CanvasRulerRenderer.drawSpanLabels(context, { target: measure.target, measure, scene });
    }

    context.fillStyle = CANVAS_OVERLAY_PALETTE.rulerBackground;
    context.fillRect(0, 0, CANVAS_MEASURE_CONFIG.rulerThickness, CANVAS_MEASURE_CONFIG.rulerThickness);
    context.restore();
  }

  private static axes(measure: CanvasMeasure, scene: CanvasScene): { readonly horizontal: RulerAxis; readonly vertical: RulerAxis }
  {
    const { rect, viewBox } = measure.space;
    const scale = FrameLocalSpace.scale(measure.space);
    const { zoom, pan } = scene.camera;

    return {
      horizontal: { origin: (rect.x - viewBox.minX * scale.x) * zoom + pan.x, unitPx: scale.x * zoom, length: scene.width },
      vertical: { origin: (rect.y - viewBox.minY * scale.y) * zoom + pan.y, unitPx: scale.y * zoom, length: scene.height },
    };
  }

  private static drawBars(context: CanvasRenderingContext2D, scene: CanvasScene): void
  {
    const thickness = CANVAS_MEASURE_CONFIG.rulerThickness;

    context.fillStyle = CANVAS_OVERLAY_PALETTE.rulerBackground;
    context.fillRect(0, 0, scene.width, thickness);
    context.fillRect(0, thickness, thickness, scene.height - thickness);

    context.strokeStyle = CANVAS_OVERLAY_PALETTE.rulerBorder;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(thickness, thickness - 0.5);
    context.lineTo(scene.width, thickness - 0.5);
    context.moveTo(thickness - 0.5, thickness);
    context.lineTo(thickness - 0.5, scene.height);
    context.stroke();
  }

  private static screenSpan(target: FrameRect, scene: CanvasScene): FrameRect
  {
    const { zoom, pan } = scene.camera;

    return { x: target.x * zoom + pan.x, y: target.y * zoom + pan.y, width: target.width * zoom, height: target.height * zoom };
  }

  private static drawSpan(context: CanvasRenderingContext2D, span: FrameRect): void
  {
    const thickness = CANVAS_MEASURE_CONFIG.rulerThickness;

    context.fillStyle = CANVAS_OVERLAY_PALETTE.rulerHighlight;
    context.fillRect(span.x, 0, span.width, thickness);
    context.fillRect(0, span.y, thickness, span.height);
  }

  private static drawHorizontalTicks(context: CanvasRenderingContext2D, axis: RulerAxis): void
  {
    const config = CANVAS_MEASURE_CONFIG;

    context.strokeStyle = CANVAS_OVERLAY_PALETTE.rulerTick;
    context.fillStyle = CANVAS_OVERLAY_PALETTE.rulerText;
    context.textBaseline = "top";
    context.beginPath();

    for (const tick of RulerTicks.compute(axis)) {
      if (tick.px < config.rulerThickness) {
        continue;
      }

      const x = Math.round(tick.px) + 0.5;
      context.moveTo(x, config.rulerThickness);
      context.lineTo(x, config.rulerThickness - (tick.major ? config.majorTickPx : config.minorTickPx));

      if (tick.major) {
        context.fillText(RulerTicks.format(tick.value), x + config.labelInsetPx, config.labelInsetPx);
      }
    }

    context.stroke();
  }

  private static drawVerticalTicks(context: CanvasRenderingContext2D, axis: RulerAxis): void
  {
    const config = CANVAS_MEASURE_CONFIG;

    context.strokeStyle = CANVAS_OVERLAY_PALETTE.rulerTick;
    context.fillStyle = CANVAS_OVERLAY_PALETTE.rulerText;
    context.textBaseline = "top";
    context.beginPath();

    for (const tick of RulerTicks.compute(axis)) {
      if (tick.px < config.rulerThickness) {
        continue;
      }

      const y = Math.round(tick.px) + 0.5;
      context.moveTo(config.rulerThickness, y);
      context.lineTo(config.rulerThickness - (tick.major ? config.majorTickPx : config.minorTickPx), y);

      if (tick.major) {
        context.save();
        context.translate(config.labelInsetPx, y - config.labelInsetPx);
        context.rotate(-Math.PI / 2);
        context.fillText(RulerTicks.format(tick.value), 0, 0);
        context.restore();
      }
    }

    context.stroke();
  }

  private static drawSpanLabels(context: CanvasRenderingContext2D, input: { readonly target: FrameRect; readonly measure: CanvasMeasure; readonly scene: CanvasScene }): void
  {
    const { rect, viewBox } = input.measure.space;
    const scale = FrameLocalSpace.scale(input.measure.space);
    const span = CanvasRulerRenderer.screenSpan(input.target, input.scene);
    const thickness = CANVAS_MEASURE_CONFIG.rulerThickness;
    const height = thickness - 4;
    const startX = viewBox.minX + (input.target.x - rect.x) / scale.x;
    const startY = viewBox.minY + (input.target.y - rect.y) / scale.y;
    const fill = CANVAS_OVERLAY_PALETTE.selectionBlue;

    CanvasPill.draw(context, { center: { x: span.x, y: thickness / 2 }, text: RulerTicks.format(startX), fill, height });
    CanvasPill.draw(context, { center: { x: span.x + span.width, y: thickness / 2 }, text: RulerTicks.format(startX + input.target.width / scale.x), fill, height });

    for (const [y, value] of [[span.y, startY], [span.y + span.height, startY + input.target.height / scale.y]] as const) {
      context.save();
      context.translate(thickness / 2, y);
      context.rotate(-Math.PI / 2);
      CanvasPill.draw(context, { center: { x: 0, y: 0 }, text: RulerTicks.format(value), fill, height });
      context.restore();
    }
  }
}
