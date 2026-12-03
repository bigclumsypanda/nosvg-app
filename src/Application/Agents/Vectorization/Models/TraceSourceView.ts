import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

export class TraceSourceView
{
  static render(svg: string, sourceToFrame: Matrix2D, width: number, height: number): string
  {
    const tree = SvgTreeParser.parse(svg);

    const frameToSource: SvgElement = {
      kind: "element",
      name: "g",
      attrs: [["transform", AffineMatrix.serialize(AffineMatrix.invert(sourceToFrame))]],
      children: tree.root.children,
    };

    const attrs: (readonly [string, string])[] = [
      ...tree.root.attrs.filter(([name]) => name !== "viewBox" && name !== "width" && name !== "height"),
      ["viewBox", `0 0 ${width} ${height}`],
    ];

    return SvgSerializer.serialize({ root: { ...tree.root, attrs, children: [frameToSource] }, trailing: tree.trailing });
  }
}
