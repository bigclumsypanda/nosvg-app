import type { IndexedElement } from "@/Application/Documents/Interfaces/IndexedElement";
import type { ResolvedLayer } from "@/Application/Documents/Interfaces/ResolvedLayer";
import type { SubtreeExtractionWarning } from "@/Application/Documents/Interfaces/SubtreeExtractionWarning";
import { SubtreeDependencyCollector } from "@/Application/Documents/Subtree/SubtreeDependencyCollector";
import { SubtreeIdRewriter } from "@/Application/Documents/Subtree/SubtreeIdRewriter";
import { SubtreePresentationContext } from "@/Application/Documents/Subtree/SubtreePresentationContext";
import { SubtreeStandaloneRootBuilder } from "@/Application/Documents/Subtree/SubtreeStandaloneRootBuilder";
import { SubtreeTreeWalker } from "@/Application/Documents/Subtree/SubtreeTreeWalker";
import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";

export class LayeredExportCompositeBuilder
{
  static buildComposite(input: {
    readonly tree: SvgTree;
    readonly roots: readonly ResolvedLayer[];
    readonly sharedViewBox: ViewBox;
    readonly idIndex: ReadonlyMap<string, IndexedElement>;
    readonly warnings: SubtreeExtractionWarning[];
  }): string
  {
    const contents: SvgElement[] = [];
    const keptSources = new Set<SvgElement>();
    const keptIds = new Set<string>();

    for (const root of input.roots) {
      const full = SubtreeTreeWalker.cloneElement(root.node);
      const inherited = SubtreePresentationContext.inheritedPresentationAttributes(input.tree, root.path);
      const baked = SubtreePresentationContext.applyRootContext(full, input.tree, root.path, inherited);
      contents.push(SubtreeIdRewriter.applyPolicy(baked, "clean-export"));

      SubtreeTreeWalker.visitElements(root.node, root.path, (element) => {
        keptSources.add(element);
        const id = SvgNavigation.getAttribute(element, "id");

        if (id !== undefined) {
          keptIds.add(id);
        }
      });
    }

    const dependencies = SubtreeDependencyCollector.collect({
      warnings: input.warnings,
      idIndex: input.idIndex,
      selectedContent: keptSources,
      selectedContentIds: keptIds,
      referenceRoots: contents,
    });

    const definitionNodes = dependencies.dependencies.map((dependency) => SubtreeIdRewriter.applyPolicy(dependency, "clean-export"));
    const rewritten = SubtreeIdRewriter.rewriteOutputIdsAndReferences(contents, definitionNodes, input.warnings, "clean-export");
    const root = SubtreeStandaloneRootBuilder.create(input.tree.root, input.sharedViewBox, rewritten, "clean-export");

    return SvgSerializer.serialize({ root, trailing: "" });
  }
}
