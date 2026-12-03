import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";

import { LAYER_LABELS_CONFIG } from "../Config/LayerLabelsConfig";
import type { PixelRect } from "../Interfaces/PixelRect";
import type { RenderEffect } from "../Interfaces/RenderEffect";
import type { RenderEffectContext } from "../Interfaces/RenderEffectContext";
import type { RenderEffectLayer } from "../Interfaces/RenderEffectLayer";
import type { RenderEffectResult } from "../Interfaces/RenderEffectResult";
import type { RenderEffectScene } from "../Interfaces/RenderEffectScene";

export class LayerLabelsEffect implements RenderEffect
{
  readonly type = "labels";
  readonly summary = "labels: the layer id on every visible layer.";

  readonly properties = {
    depth: { type: "integer", minimum: 1, maximum: LAYER_LABELS_CONFIG.maxDepth, description: "labels: nesting depth (default 1)." },
    ids: { type: "array", maxItems: LAYER_LABELS_CONFIG.maxLabels, items: { type: "string" }, description: "labels: only these layer ids." },
  };

  validate(options: Readonly<Record<string, unknown>>): string | null
  {
    const { depth, ids } = options;

    if (depth !== undefined && (typeof depth !== "number" || !Number.isInteger(depth) || depth < 1 || depth > LAYER_LABELS_CONFIG.maxDepth)) {
      return `labels depth must be an integer from 1 to ${LAYER_LABELS_CONFIG.maxDepth}`;
    }

    if (ids !== undefined && (!Array.isArray(ids) || ids.length > LAYER_LABELS_CONFIG.maxLabels || ids.some((id) => typeof id !== "string"))) {
      return `labels ids must be a list of at most ${LAYER_LABELS_CONFIG.maxLabels} layer ids`;
    }

    return null;
  }

  apply(scene: RenderEffectScene, options: Readonly<Record<string, unknown>>, context: RenderEffectContext): RenderEffectResult
  {
    const visible = context.layers().filter((layer) => LayerLabelsEffect.intersectsView(scene, layer.bounds));
    const chosen = LayerLabelsEffect.choose(visible, options);
    const shown = chosen.slice(0, LAYER_LABELS_CONFIG.maxLabels);
    const placed: PixelRect[] = [];
    const boxes: string[] = [];
    const tags: string[] = [];
    const legend: Record<string, unknown>[] = [];

    for (const [index, layer] of shown.entries()) {
      const color = LAYER_LABELS_CONFIG.palette[index % LAYER_LABELS_CONFIG.palette.length] ?? "#E6194B";
      const box = LayerLabelsEffect.toPixels(scene, layer.bounds);
      const tag = LayerLabelsEffect.placeTag(scene, box, layer.id, placed);

      placed.push(tag);

      boxes.push(
        `<rect x="${box.x + 0.5}" y="${box.y + 0.5}" width="${Math.max(1, box.width - 1)}" height="${
          Math.max(1, box.height - 1)
        }" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="4 3"/>`,
      );

      tags.push(
        `<rect x="${tag.x}" y="${tag.y}" width="${tag.width}" height="${tag.height}" rx="2" fill="${color}"/><text x="${tag.x + LAYER_LABELS_CONFIG.labelPaddingX}" y="${tag.y + tag.height - 4}">${
          SvgSerializer.escapeText(layer.id)
        }</text>`,
      );

      legend.push({ id: layer.id, name: layer.name, color, bounds: LayerLabelsEffect.rounded(layer.bounds) });
    }

    const overlay = `<g>${boxes.join("")}</g><g font-family="${LAYER_LABELS_CONFIG.fontFamily}" font-size="${LAYER_LABELS_CONFIG.fontSize}" fill="#FFFFFF">${tags.join("")}</g>`;
    const closing = scene.svg.lastIndexOf("</svg>");
    const svg = closing < 0 ? scene.svg : `${scene.svg.slice(0, closing)}${overlay}${scene.svg.slice(closing)}`;

    return {
      scene: { ...scene, svg },
      report: {
        type: this.type,
        layers: legend,
        ...(chosen.length > shown.length ? { truncated: true, total: chosen.length } : {}),
        reading: "Each dashed box is one layer; its tag shows the layer id to use in tools. Bounds are frame coordinates.",
      },
    };
  }

  private static choose(layers: readonly RenderEffectLayer[], options: Readonly<Record<string, unknown>>): readonly RenderEffectLayer[]
  {
    const ids = Array.isArray(options["ids"]) ? new Set(options["ids"].filter((id): id is string => typeof id === "string")) : null;
    const depth = typeof options["depth"] === "number" ? options["depth"] : LAYER_LABELS_CONFIG.defaultDepth;

    return ids === null ? layers.filter((layer) => layer.depth <= depth) : layers.filter((layer) => ids.has(layer.id));
  }

  private static intersectsView(scene: RenderEffectScene, bounds: RenderEffectLayer["bounds"]): boolean
  {
    const view = scene.viewBox;

    return bounds.x < view.minX + view.width && view.minX < bounds.x + bounds.width && bounds.y < view.minY + view.height && view.minY < bounds.y + bounds.height;
  }

  private static toPixels(scene: RenderEffectScene, bounds: RenderEffectLayer["bounds"]): PixelRect
  {
    const scaleX = scene.artwork.width / scene.viewBox.width;
    const scaleY = scene.artwork.height / scene.viewBox.height;

    return {
      x: Math.round(scene.artwork.x + (bounds.x - scene.viewBox.minX) * scaleX),
      y: Math.round(scene.artwork.y + (bounds.y - scene.viewBox.minY) * scaleY),
      width: Math.round(bounds.width * scaleX),
      height: Math.round(bounds.height * scaleY),
    };
  }

  private static placeTag(scene: RenderEffectScene, box: PixelRect, text: string, placed: readonly PixelRect[]): PixelRect
  {
    const config = LAYER_LABELS_CONFIG;
    const width = Math.ceil(text.length * config.fontSize * config.glyphWidthShare) + config.labelPaddingX * 2;
    const x = Math.max(0, Math.min(box.x, scene.width - width));
    let y = Math.max(0, Math.min(box.y, scene.height - config.labelHeight));

    for (let attempt = 0; attempt < config.collisionShifts; attempt += 1) {
      const candidate = { x, y, width, height: config.labelHeight };

      if (!placed.some((other) => LayerLabelsEffect.overlaps(candidate, other))) {
        return candidate;
      }

      y = Math.min(scene.height - config.labelHeight, y + config.labelHeight + 1);
    }

    return { x, y, width, height: config.labelHeight };
  }

  private static overlaps(left: PixelRect, right: PixelRect): boolean
  {
    return left.x < right.x + right.width && right.x < left.x + left.width && left.y < right.y + right.height && right.y < left.y + left.height;
  }

  private static rounded(bounds: RenderEffectLayer["bounds"]): Record<string, number>
  {
    const round = (value: number): number => Math.round(value * 10) / 10;

    return { x: round(bounds.x), y: round(bounds.y), width: round(bounds.width), height: round(bounds.height) };
  }
}
