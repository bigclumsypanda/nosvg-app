import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { EditPaint } from "./EditPaint";
import { PathModel } from "./PathModel";
import { PathOffset } from "./PathOffset";

export class LineWidth
{
  static of(root: SvgElement, path: ChildPath): number | null
  {
    const node = SvgNavigation.nodeAt({ root, trailing: "" }, path);

    if (node.kind !== "element") {
      return null;
    }

    const paint = (property: string): string | undefined => EditPaint.inherited(root, path, property);
    const fill = paint("fill") ?? "black";
    const stroke = paint("stroke");

    if (stroke !== undefined && stroke !== "none" && fill === "none") {
      return LineWidth.rounded(Number.parseFloat(paint("stroke-width") ?? "1"));
    }

    if (node.name !== "path" || fill === "none") {
      return null;
    }

    const width = PathOffset.width(SvgNavigation.getAttribute(node, "d") ?? "", paint("fill-rule") === "evenodd");

    return width === null ? null : LineWidth.rounded(width);
  }

  private static rounded(value: number): number | null
  {
    return Number.isFinite(value) ? Number(PathModel.number(Math.round(value * 10) / 10)) : null;
  }
}
