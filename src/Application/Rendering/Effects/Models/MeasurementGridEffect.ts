import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";

import { MEASUREMENT_GRID_COLOR_PATTERN, MEASUREMENT_GRID_CONFIG } from "../Config/MeasurementGridConfig";
import type { RenderEffect } from "../Interfaces/RenderEffect";
import type { RenderEffectResult } from "../Interfaces/RenderEffectResult";
import type { RenderEffectScene } from "../Interfaces/RenderEffectScene";
import { MeasurementGridAxis } from "./MeasurementGridAxis";
import { RenderSceneMargins } from "./RenderSceneMargins";

export class MeasurementGridEffect implements RenderEffect
{
  readonly type = "grid";
  readonly summary = "grid: rulers and lines in frame coordinates to measure sizes and positions.";

  readonly properties = {
    step: { type: "number", exclusiveMinimum: 0, description: "grid: frame units between lines (default automatic)." },
    color: { type: "string", description: "grid: #RRGGBB contrasting with the artwork (default magenta)." },
    opacity: { type: "number", minimum: 0.05, maximum: 1, description: "grid: default 0.55." },
  };

  validate(options: Readonly<Record<string, unknown>>): string | null
  {
    const { step, color, opacity } = options;

    if (step !== undefined && (typeof step !== "number" || !Number.isFinite(step) || step <= 0 || step > MEASUREMENT_GRID_CONFIG.maxStep)) {
      return "grid step must be a positive number of frame units";
    }

    if (color !== undefined && (typeof color !== "string" || !MEASUREMENT_GRID_COLOR_PATTERN.test(color))) {
      return "grid color must be #RGB or #RRGGBB";
    }

    if (opacity !== undefined && (typeof opacity !== "number" || opacity < MEASUREMENT_GRID_CONFIG.minOpacity || opacity > 1)) {
      return `grid opacity must be between ${MEASUREMENT_GRID_CONFIG.minOpacity} and 1`;
    }

    return null;
  }

  apply(scene: RenderEffectScene, options: Readonly<Record<string, unknown>>): RenderEffectResult
  {
    const config = MEASUREMENT_GRID_CONFIG;
    const color = typeof options["color"] === "string" ? options["color"] : config.defaultColor;
    const opacity = typeof options["opacity"] === "number" ? options["opacity"] : config.defaultOpacity;
    const ruler = config.rulerSize;
    const grown = RenderSceneMargins.grow(scene, { left: ruler, top: ruler });
    const next: RenderEffectScene = { ...scene, width: grown.width, height: grown.height, artwork: grown.artwork };
    const pixelsPerUnit = Math.min(next.artwork.width / scene.viewBox.width, next.artwork.height / scene.viewBox.height);
    const step = MeasurementGridAxis.effectiveStep(typeof options["step"] === "number" ? options["step"] : undefined, pixelsPerUnit);
    const labelEvery = MeasurementGridAxis.labelEvery(step, pixelsPerUnit);
    const style = { color, opacity, step, labelEvery };

    const svg = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${next.width}" height="${next.height}" viewBox="0 0 ${next.width} ${next.height}">`,
      `<rect x="0" y="0" width="${next.width}" height="${ruler}" fill="${config.rulerBackground}"/>`,
      `<rect x="0" y="0" width="${ruler}" height="${next.height}" fill="${config.rulerBackground}"/>`,
      grown.content,
      MeasurementGridEffect.lines(next, style),
      MeasurementGridEffect.rulers(next, style),
      "</svg>",
    ].join("");

    return {
      scene: { ...next, svg },
      report: {
        type: this.type,
        step,
        labeledEvery: MeasurementGridAxis.format(step * labelEvery),
        color,
        opacity,
        artworkOffsetPx: { x: next.artwork.x, y: next.artwork.y },
        pixelsPerFrameUnit: Math.round(pixelsPerUnit * 1000) / 1000,
        reading: `Ruler numbers are frame coordinates (the numbers your SVG uses). The artwork starts at image pixel (${next.artwork.x}, ${next.artwork.y}); a grid line is drawn every ${
          MeasurementGridAxis.format(step)
        } frame units.`,
      },
    };
  }

  private static lines(scene: RenderEffectScene, style: { readonly color: string; readonly opacity: number; readonly step: number; readonly labelEvery: number }): string
  {
    const { artwork } = scene;
    const minor = style.opacity * MEASUREMENT_GRID_CONFIG.minorOpacityShare;
    const parts: string[] = [];

    MeasurementGridEffect.each(scene, "x", style, (position, labeled) => {
      parts.push(`<line x1="${position}" y1="${artwork.y}" x2="${position}" y2="${artwork.y + artwork.height}" stroke-opacity="${labeled ? style.opacity : minor}"/>`);
    });

    MeasurementGridEffect.each(scene, "y", style, (position, labeled) => {
      parts.push(`<line x1="${artwork.x}" y1="${position}" x2="${artwork.x + artwork.width}" y2="${position}" stroke-opacity="${labeled ? style.opacity : minor}"/>`);
    });

    const frame = `<rect x="${artwork.x + 0.5}" y="${artwork.y + 0.5}" width="${Math.max(0, artwork.width - 1)}" height="${
      Math.max(0, artwork.height - 1)
    }" fill="none" stroke-opacity="${style.opacity}"/>`;

    return `<g fill="none" stroke="${style.color}" stroke-width="1" shape-rendering="crispEdges">${parts.join("")}${frame}</g>`;
  }

  private static rulers(scene: RenderEffectScene, style: { readonly color: string; readonly opacity: number; readonly step: number; readonly labelEvery: number }): string
  {
    const config = MEASUREMENT_GRID_CONFIG;
    const ruler = config.rulerSize;
    const ticks: string[] = [];
    const labels: string[] = [];
    const baseline = ruler / 2 + config.fontSize / 2 - 1;

    MeasurementGridEffect.each(scene, "x", style, (position, labeled, value) => {
      const length = labeled ? config.majorTickPx : config.minorTickPx;

      ticks.push(`<line x1="${position}" y1="${ruler - length}" x2="${position}" y2="${ruler}"/>`);

      if (labeled) {
        const anchor = MeasurementGridEffect.anchor(position, value, { start: ruler, end: scene.width });

        labels.push(`<text x="${anchor.at}" y="${baseline - 3}" text-anchor="${anchor.anchor}">${SvgSerializer.escapeText(MeasurementGridAxis.format(value))}</text>`);
      }
    });

    MeasurementGridEffect.each(scene, "y", style, (position, labeled, value) => {
      const length = labeled ? config.majorTickPx : config.minorTickPx;

      ticks.push(`<line x1="${ruler - length}" y1="${position}" x2="${ruler}" y2="${position}"/>`);

      if (labeled) {
        const anchor = MeasurementGridEffect.verticalAnchor(position, value, { start: ruler, end: scene.height });

        labels.push(`<text transform="translate(${baseline - 3} ${anchor.at}) rotate(-90)" text-anchor="${anchor.anchor}">${SvgSerializer.escapeText(MeasurementGridAxis.format(value))}</text>`);
      }
    });

    const edges = `<line x1="${ruler}" y1="${ruler - 0.5}" x2="${scene.width}" y2="${ruler - 0.5}"/><line x1="${ruler - 0.5}" y1="${ruler}" x2="${ruler - 0.5}" y2="${scene.height}"/>`;

    return [
      `<g stroke="${style.color}" stroke-width="1" shape-rendering="crispEdges">${ticks.join("")}${edges}</g>`,
      `<g font-family="${config.fontFamily}" font-size="${config.fontSize}" fill="${config.rulerText}">${labels.join("")}</g>`,
    ].join("");
  }

  private static each(scene: RenderEffectScene, axis: "x" | "y", style: { readonly step: number; readonly labelEvery: number }, draw: (position: number, labeled: boolean, value: number) => void): void
  {
    const min = axis === "x" ? scene.viewBox.minX : scene.viewBox.minY;
    const length = axis === "x" ? scene.viewBox.width : scene.viewBox.height;
    const offset = axis === "x" ? scene.artwork.x : scene.artwork.y;
    const pixels = axis === "x" ? scene.artwork.width : scene.artwork.height;

    for (const value of MeasurementGridAxis.values(min, length, style.step)) {
      const index = Math.round(value / style.step);
      const position = Math.round(offset + ((value - min) * pixels) / length) + 0.5;

      draw(Math.min(position, offset + pixels - 0.5), index % style.labelEvery === 0, value);
    }
  }

  private static anchor(position: number, value: number, bounds: { readonly start: number; readonly end: number }): { readonly at: number; readonly anchor: string }
  {
    const half = MeasurementGridEffect.labelWidth(value) / 2;

    if (position - half < bounds.start) {
      return { at: position + 2, anchor: "start" };
    }

    if (position + half > bounds.end) {
      return { at: position - 2, anchor: "end" };
    }

    return { at: position, anchor: "middle" };
  }

  private static verticalAnchor(position: number, value: number, bounds: { readonly start: number; readonly end: number }): { readonly at: number; readonly anchor: string }
  {
    const half = MeasurementGridEffect.labelWidth(value) / 2;

    if (position - half < bounds.start) {
      return { at: position + 2, anchor: "end" };
    }

    if (position + half > bounds.end) {
      return { at: position - 2, anchor: "start" };
    }

    return { at: position, anchor: "middle" };
  }

  private static labelWidth(value: number): number
  {
    return MeasurementGridAxis.format(value).length * MEASUREMENT_GRID_CONFIG.fontSize * 0.6;
  }
}
