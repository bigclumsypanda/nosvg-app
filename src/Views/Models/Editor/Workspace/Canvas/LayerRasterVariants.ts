import type { FrameContent } from "@/Domain/Project/Interfaces/FrameContent";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";
import { DrawOrderCompiler } from "@/Domain/Sorting/Models/DrawOrderCompiler";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

// Keep the root <svg> visible: WebKit skips painting a whole SVG image whose root is hidden.
export class LayerRasterVariants
{
  static build(
    input: { readonly content: Pick<FrameContent, "artwork" | "manifest">; readonly paths: readonly ChildPath[]; readonly sortingLayers: readonly SortingLayer[] },
  ): { readonly without: string; readonly only: string }
  {
    const tree = SvgTreeParser.parse(input.content.artwork);
    let without = tree;
    let only = tree;

    for (const [index, child] of tree.root.children.entries()) {
      if (child.kind === "element") {
        only = SvgMutations.setAttribute(only, [index], "visibility", "hidden");
      }
    }

    for (const path of input.paths) {
      without = SvgMutations.setAttribute(without, path, "display", "none");
      only = SvgMutations.setAttribute(only, path, "visibility", "visible");
    }

    const paint = (artwork: SvgTree): string => SvgSerializer.serialize(DrawOrderCompiler.compile({ artwork, manifest: input.content.manifest, sortingLayers: input.sortingLayers }).artwork);

    return { without: paint(without), only: paint(only) };
  }
}
