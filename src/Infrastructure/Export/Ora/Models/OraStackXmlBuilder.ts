import type { LayeredExportNode } from "@/Application/Documents/Interfaces/LayeredExportNode";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportSurface } from "@/Application/Documents/Interfaces/LayeredExportSurface";

export class OraStackXmlBuilder
{
  static buildXml(plan: LayeredExportPlan, surfaces: readonly LayeredExportSurface[], fileForLayer: (nodePath: readonly number[]) => string): string
  {
    const byPath = new Map<string, LayeredExportSurface>();

    for (const surface of surfaces) {
      byPath.set(surface.nodePath.join("."), surface);
    }

    const lines = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      `<image version="0.0.6" w="${plan.canvas.width}" h="${plan.canvas.height}">`,
      "  <stack>",
    ];

    for (const line of OraStackXmlBuilder.buildLevel(plan.roots, [], byPath, fileForLayer, 2)) {
      lines.push(line);
    }

    lines.push("  </stack>");
    lines.push("</image>");

    return `${lines.join("\n")}\n`;
  }

  private static buildLevel(
    nodes: readonly LayeredExportNode[],
    prefix: readonly number[],
    byPath: ReadonlyMap<string, LayeredExportSurface>,
    fileForLayer: (nodePath: readonly number[]) => string,
    depth: number,
  ): string[]
  {
    const lines: string[] = [];
    const ordered = [...nodes].reverse();

    for (let position = 0; position < ordered.length; position += 1) {
      const node = ordered[position]!;
      const nodePath = [...prefix, nodes.length - 1 - position];
      const indent = "  ".repeat(depth);

      if (node.kind === "group") {
        const hidden = node.visible ? "" : ' visibility="hidden"';
        lines.push(`${indent}<stack name="${OraStackXmlBuilder.escape(node.name)}"${hidden} isolation="isolate" composite-op="svg:src-over">`);
        lines.push(...OraStackXmlBuilder.buildLevel(node.children, nodePath, byPath, fileForLayer, depth + 1));
        lines.push(`${indent}</stack>`);

        continue;
      }

      lines.push(`${indent}${OraStackXmlBuilder.layerTag(node, nodePath, byPath, fileForLayer)}`);
    }

    return lines;
  }

  private static layerTag(
    node: Extract<LayeredExportNode, { kind: "raster" }>,
    nodePath: readonly number[],
    byPath: ReadonlyMap<string, LayeredExportSurface>,
    fileForLayer: (nodePath: readonly number[]) => string,
  ): string
  {
    const surface = byPath.get(nodePath.join("."));

    if (surface === undefined) {
      throw new Error(`ORA export has no rendered surface for layer '${node.name}'`);
    }

    OraStackXmlBuilder.assertIntegerOffset(surface.x, node.name, "x");
    OraStackXmlBuilder.assertIntegerOffset(surface.y, node.name, "y");

    const hidden = node.visible ? "" : ' visibility="hidden"';
    const locked = node.locked ? ' edit-locked="true"' : "";

    return `<layer name="${OraStackXmlBuilder.escape(node.name)}" src="${fileForLayer(nodePath)}" x="${surface.x}" y="${surface.y}"${hidden}${locked} composite-op="svg:src-over"/>`;
  }

  private static assertIntegerOffset(value: number, layerName: string, axis: string): void
  {
    if (!Number.isInteger(value)) {
      throw new Error(`ORA export needs integer ${axis} offsets, layer '${layerName}' has ${value}`);
    }
  }

  private static escape(value: string): string
  {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }
}
