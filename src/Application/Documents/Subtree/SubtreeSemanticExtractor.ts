import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import type { SemanticSubtreeSource } from "../Interfaces/SemanticSubtreeSource";
import type { SubtreeExtractionOptions } from "../Interfaces/SubtreeExtractionOptions";
import type { SubtreeExtractionResult } from "../Interfaces/SubtreeExtractionResult";
import type { SubtreeExtractionWarning } from "../Interfaces/SubtreeExtractionWarning";
import { SubtreeDependencyCollector } from "./SubtreeDependencyCollector";
import { SubtreeIdRewriter } from "./SubtreeIdRewriter";
import { SubtreeOutputMetrics } from "./SubtreeOutputMetrics";
import { SubtreePresentationContext } from "./SubtreePresentationContext";
import { SubtreeSelectionResolver } from "./SubtreeSelectionResolver";
import { SubtreeStandaloneRootBuilder } from "./SubtreeStandaloneRootBuilder";
import { SubtreeViewBox } from "./SubtreeViewBox";

export class SubtreeSemanticExtractor
{
  static extract(source: SemanticSubtreeSource, options: SubtreeExtractionOptions): SubtreeExtractionResult
  {
    SubtreeSelectionResolver.assertRevision(source.revision);
    const policy = options.policy ?? "ai";
    const padding = options.padding ?? 0;
    SubtreeSelectionResolver.assertPadding(padding);
    const maxBytes = options.maxBytes ?? null;

    if (maxBytes !== null) {
      SubtreeSelectionResolver.assertMaxBytes(maxBytes);
    }

    const tree = typeof source.artwork === "string" ? SvgTreeParser.parse(source.artwork) : source.artwork;
    const warnings: SubtreeExtractionWarning[] = [];
    const normalizedResolved = SubtreeSelectionResolver.resolveSelection(tree, options.layerIds, warnings);
    const idIndex = SubtreeSelectionResolver.indexElements(tree, warnings);
    const prepared = normalizedResolved.map((layer) => SubtreeSelectionResolver.prepareSelection(layer));
    const selectedContent = SubtreeSelectionResolver.unionSets(prepared.map((selection) => selection.sourceContent));
    const selectedContentIds = SubtreeSelectionResolver.collectElementIds(selectedContent);

    const content = normalizedResolved.map((layer, index) => {
      const selection = prepared[index]!;
      const inherited = SubtreePresentationContext.inheritedPresentationAttributes(tree, layer.path);
      const transformed = SubtreePresentationContext.applyRootContext(selection.content, tree, layer.path, inherited);

      return SubtreeIdRewriter.applyPolicy(transformed, policy);
    });

    const dependencies = SubtreeDependencyCollector.collect({
      warnings,
      idIndex,
      selectedContent,
      selectedContentIds,
      referenceRoots: content,
    });

    const definitionNodes = dependencies.dependencies.map((dependency) => SubtreeIdRewriter.applyPolicy(dependency, policy));
    const rewritten = SubtreeIdRewriter.rewriteOutputIdsAndReferences(content, definitionNodes, warnings, policy);
    const boundsMeasurement = SubtreePresentationContext.measureSelection(tree, normalizedResolved);
    const viewBox = SubtreeViewBox.createViewBox(tree.root, boundsMeasurement, padding, warnings);
    const root = SubtreeStandaloneRootBuilder.create(tree.root, viewBox, rewritten, policy);
    const svg = SvgSerializer.serialize({ root, trailing: "" });
    const estimatedBytes = SubtreeOutputMetrics.utf8ByteLength(svg);
    const sizeExceeded = maxBytes !== null && estimatedBytes > maxBytes;

    if (sizeExceeded) {
      warnings.push({
        code: "size.exceeded",
        message: `extracted SVG is ${estimatedBytes} bytes, over the ${maxBytes}-byte advisory budget`,
      });
    }

    if (SubtreeOutputMetrics.hasUnsupportedEffectBounds(rewritten)) {
      warnings.push({
        code: "bounds.approximate",
        message: "bounds include fill and stroke geometry but not marker or filter extents",
      });
    }

    return {
      svg,
      policy,
      revision: source.revision,
      layerIds: normalizedResolved.map((layer) => layer.id),
      layers: normalizedResolved.map((layer) => ({
        id: layer.id,
        name: source.manifest.layers[layer.id]?.name ?? layer.id,
      })),
      bounds: boundsMeasurement.bounds,
      boundsSemantics: boundsMeasurement.semantics,
      viewBox,
      padding,
      estimatedBytes,
      maxBytes,
      sizeExceeded,
      warnings,
    };
  }
}
