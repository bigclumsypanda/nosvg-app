import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import type { TransformSelectionTarget } from "@/Domain/Geometry/Interfaces/TransformSelectionTarget";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

export class AlignmentReferenceResolver
{
  static resolve(input: {
    readonly tree: SvgTree;
    readonly manifest: NoSvgManifest;
    readonly targets: readonly TransformSelectionTarget[];
    readonly relativeTo: string;
  }): Rect
  {
    if (input.relativeTo === "frame") {
      const viewBox = input.manifest.canvas.viewBox;

      return { x: viewBox.minX, y: viewBox.minY, width: viewBox.width, height: viewBox.height };
    }

    if (input.relativeTo === "selection") {
      const bounds = BoundsMeasure.forSelection(input.tree, { paths: input.targets.map((target) => target.path) }).bounds;

      if (bounds === null) {
        throw new Error("align_layers: the selected layers paint nothing measurable");
      }

      return bounds;
    }

    const resolved = SvgNavigation.resolveTarget(input.tree, input.relativeTo);

    if (resolved === undefined) {
      throw new Error(`align_layers: relativeTo layer '${input.relativeTo}' does not exist`);
    }

    const bounds = BoundsMeasure.forPath(input.tree, resolved.path).bounds;

    if (bounds === null) {
      throw new Error(`align_layers: relativeTo layer '${input.relativeTo}' paints nothing measurable`);
    }

    return bounds;
  }
}
