import { EDIT_GROUP_ELEMENTS, EDIT_SHAPE_ELEMENTS } from "@/Domain/Editing/Config/EditingConfig";
import { EditPaint } from "@/Domain/Editing/Models/EditPaint";
import { LineWidth } from "@/Domain/Editing/Models/LineWidth";
import { PathComponents } from "@/Domain/Editing/Models/PathComponents";
import { PathModel } from "@/Domain/Editing/Models/PathModel";
import { PathOffset } from "@/Domain/Editing/Models/PathOffset";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import type { LayerShapeChange } from "../Types/LayerShapeChange";

export class LayerShapeThickness
{
  private static readonly inheritedPaint = ["fill", "stroke", "stroke-width", "fill-rule"] as const;

  static apply(node: SvgElement, by: number, inherited: Readonly<Record<string, string | undefined>> = {}): SvgElement
  {
    const paint = Object.fromEntries(LayerShapeThickness.inheritedPaint.map((property) => [property, EditPaint.read(node, property) ?? inherited[property]]));
    const id = SvgNavigation.getAttribute(node, "id") ?? `<${node.name}>`;

    if (EDIT_GROUP_ELEMENTS.has(node.name)) {
      const children = node.children.map((child) => LayerShapeThickness.isDrawn(child) ? LayerShapeThickness.apply(child, by, paint) : child);

      if (!node.children.some((child) => LayerShapeThickness.isDrawn(child))) {
        throw new Error(`group '${id}' holds no shapes to make thicker or thinner`);
      }

      return { ...node, children };
    }

    if (LayerShapeThickness.painted(paint["stroke"]) && !LayerShapeThickness.painted(paint["fill"] ?? "black")) {
      const width = Number.parseFloat(paint["stroke-width"] ?? "1") + by;

      if (!(width > 0)) {
        throw new Error(`the stroke of '${id}' is thinner than ${-by}: nothing would be left — remove it instead`);
      }

      return EditPaint.write(node, "stroke-width", PathModel.number(width));
    }

    if (node.name !== "path") {
      throw new Error(`'${id}' is a filled <${node.name}>; thickness changes stroked shapes and filled paths such as traced lines`);
    }

    const before = SvgNavigation.getAttribute(node, "d") ?? "";
    const d = PathOffset.offset(before, by / 2, paint["fill-rule"] === "evenodd");

    if (d.length === 0) {
      throw new Error(`line '${id}' is thinner than ${-by}: nothing would be left — remove it instead`);
    }

    if (by < 0 && LayerShapeThickness.topology(d) !== LayerShapeThickness.topology(before)) {
      throw new Error(`line '${id}' is thinner than ${-by} in places and would break into pieces: use a smaller change`);
    }

    return { ...node, attrs: node.attrs.map(([name, value]) => [name, name === "d" ? d : value] as const) };
  }

  static note(before: SvgElement, after: SvgElement, changes: readonly LayerShapeChange[]): { readonly code: string; readonly message: string } | null
  {
    const widths = changes.flatMap((change) => change.action === "thickness" ? LayerShapeThickness.lines(after, change.id) : []).flatMap((id) => {
      const was = SvgNavigation.findBySvgId({ root: before, trailing: "" }, id);
      const now = SvgNavigation.findBySvgId({ root: after, trailing: "" }, id);
      const from = was === undefined ? null : LineWidth.of(before, was.path);
      const to = now === undefined ? null : LineWidth.of(after, now.path);

      return from === null || to === null ? [] : [`${id} about ${from} → ${to} wide`];
    });

    return widths.length === 0 ? null : { code: "line_widths", message: widths.join("; ") };
  }

  private static lines(root: SvgElement, id: string): readonly string[]
  {
    const found = SvgNavigation.findBySvgId({ root, trailing: "" }, id);

    if (found === undefined || !EDIT_GROUP_ELEMENTS.has(found.node.name)) {
      return found === undefined ? [] : [id];
    }

    return found.node.children.flatMap((child) => child.kind === "element" ? LayerShapeThickness.lines(found.node, SvgNavigation.getAttribute(child, "id") ?? "") : []);
  }

  private static topology(d: string): string
  {
    const components = PathComponents.of(d);

    return `${components.length}/${components.reduce((sum, contours) => sum + contours.length, 0)}`;
  }

  private static isDrawn(child: SvgElement["children"][number]): child is SvgElement
  {
    return child.kind === "element" && (EDIT_SHAPE_ELEMENTS.has(child.name) || EDIT_GROUP_ELEMENTS.has(child.name));
  }

  private static painted(value: string | undefined): boolean
  {
    return value !== undefined && value !== "none" && value !== "transparent";
  }
}
