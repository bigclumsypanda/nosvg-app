import type { DrawingStroke } from "@/Domain/Drawing/Interfaces/DrawingStroke";
import { StrokeElementBuilder } from "@/Domain/Drawing/Models/StrokeElementBuilder";
import { StrokeFilterDefs } from "@/Domain/Drawing/Models/StrokeFilterDefs";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export class DrawingStrokeElements
{
  static of(stroke: DrawingStroke, layerId: string): { readonly element: SvgElement; readonly definitions: readonly SvgElement[] } | null
  {
    const element = StrokeElementBuilder.isMergeable(stroke) ? StrokeElementBuilder.path([stroke], layerId) : StrokeElementBuilder.shape(stroke, layerId);

    if (element === null) {
      return null;
    }

    const defs = StrokeFilterDefs.build({ layerId, strokes: [stroke] });
    const definitions = defs === null ? [] : defs.children.filter((child): child is SvgElement => child.kind === "element");

    return { element, definitions };
  }
}
