import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { LOCAL_REFERENCE } from "../Config/SubtreeExtractionConfig";
import type { DependencyCollector } from "../Interfaces/DependencyCollector";
import type { ExtractionContext } from "../Interfaces/ExtractionContext";
import type { IndexedElement } from "../Interfaces/IndexedElement";
import type { SubtreeExtractionWarning } from "../Interfaces/SubtreeExtractionWarning";
import type { SubtreeExtractionWarningCode } from "../Types/SubtreeExtractionWarningCode";
import { SubtreeTreeWalker } from "./SubtreeTreeWalker";

export class SubtreeDependencyCollector
{
  static collect(input: {
    readonly warnings: SubtreeExtractionWarning[];
    readonly idIndex: ReadonlyMap<string, IndexedElement>;
    readonly selectedContent: ReadonlySet<SvgElement>;
    readonly selectedContentIds: ReadonlySet<string>;
    readonly referenceRoots: readonly SvgElement[];
  }): DependencyCollector
  {
    const dependencies: SvgElement[] = [];
    const visitedDependencyIds = new Set<string>();

    const context: ExtractionContext = {
      ...input,
      dependencies,
      visitedDependencyIds,
    };

    for (const selection of input.referenceRoots) {
      SubtreeDependencyCollector.visitReferences(selection, new Set<string>(), context);
    }

    return { dependencies };
  }

  static localReferenceIds(node: SvgElement): readonly string[]
  {
    const ids = new Set<string>();

    SubtreeTreeWalker.visitElements(node, [], (element) => {
      for (const [name, value] of element.attrs) {
        if (name === "href" || name === "xlink:href") {
          if (value.startsWith("#")) {
            ids.add(value.slice(1));
          }

          continue;
        }

        let match: RegExpExecArray | null;
        LOCAL_REFERENCE.lastIndex = 0;

        while ((match = LOCAL_REFERENCE.exec(value)) !== null) {
          ids.add(match[1]!);
        }
      }
    });

    return [...ids];
  }

  static addWarning(warnings: SubtreeExtractionWarning[], code: SubtreeExtractionWarningCode, message: string): void
  {
    if (!warnings.some((warning) => warning.code === code && warning.message === message)) {
      warnings.push({ code, message });
    }
  }

  private static visitDependency(dependency: SvgElement, dependencyId: string | undefined, chain: ReadonlySet<string>, context: ExtractionContext): void
  {
    if (dependencyId !== undefined) {
      if (chain.has(dependencyId)) {
        SubtreeDependencyCollector.addWarning(context.warnings, "reference.cycle", `cyclic local reference involving '#${dependencyId}'`);

        return;
      }

      if (context.visitedDependencyIds.has(dependencyId)) {
        return;
      }

      context.visitedDependencyIds.add(dependencyId);
    }

    const nextChain = new Set(chain);

    if (dependencyId !== undefined) {
      nextChain.add(dependencyId);
    }

    SubtreeDependencyCollector.visitReferences(dependency, nextChain, context);
  }

  private static visitReferences(node: SvgElement, chain: ReadonlySet<string>, context: ExtractionContext): void
  {
    for (const referenceId of SubtreeDependencyCollector.localReferenceIds(node)) {
      if (context.selectedContentIds.has(referenceId)) {
        continue;
      }

      if (chain.has(referenceId)) {
        SubtreeDependencyCollector.addWarning(context.warnings, "reference.cycle", `cyclic local reference involving '#${referenceId}'`);
        continue;
      }

      if (context.visitedDependencyIds.has(referenceId)) {
        continue;
      }

      const target = context.idIndex.get(referenceId)?.node;

      if (target === undefined) {
        SubtreeDependencyCollector.addWarning(context.warnings, "reference.missing", `local reference '#${referenceId}' is missing`);
        continue;
      }

      if (context.selectedContent.has(target)) {
        continue;
      }

      context.dependencies.push(SubtreeTreeWalker.cloneElement(target));
      SubtreeDependencyCollector.visitDependency(target, referenceId, chain, context);
    }
  }
}
