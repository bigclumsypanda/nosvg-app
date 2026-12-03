import { RasterSettingsResolver } from "@/Application/Documents/Export/RasterSettingsResolver";
import type { LayeredDecomposedNode, LayeredRootItem, LayeredSingleRoot } from "@/Application/Documents/Interfaces/LayeredExportDecomposition";
import type { LayeredExportPlan } from "@/Application/Documents/Interfaces/LayeredExportPlan";
import type { LayeredExportRequest } from "@/Application/Documents/Interfaces/LayeredExportRequest";
import type { LayeredExportWarning } from "@/Application/Documents/Interfaces/LayeredExportWarning";
import type { ResolvedLayer } from "@/Application/Documents/Interfaces/ResolvedLayer";
import type { SubtreeExtractionWarning } from "@/Application/Documents/Interfaces/SubtreeExtractionWarning";
import { SubtreePresentationContext } from "@/Application/Documents/Subtree/SubtreePresentationContext";
import { SubtreeSelectionResolver } from "@/Application/Documents/Subtree/SubtreeSelectionResolver";
import { SubtreeViewBox } from "@/Application/Documents/Subtree/SubtreeViewBox";
import type { SemanticTree } from "@/Domain/Layers/Interfaces/SemanticTree";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import { RasterExportPlanner } from "../RasterExportPlanner";
import { LayeredExportCompositeBuilder } from "./LayeredExportCompositeBuilder";
import { LayeredExportDecomposer } from "./LayeredExportDecomposer";
import { LayeredExportMemoryEstimator } from "./LayeredExportMemoryEstimator";
import { LayeredExportNodeMaterializer } from "./LayeredExportNodeMaterializer";
import { LayeredExportSubsetFlattener } from "./LayeredExportSubsetFlattener";

export class LayeredExportPlanner
{
  static plan(request: LayeredExportRequest): LayeredExportPlan
  {
    SubtreeSelectionResolver.assertRevision(request.snapshot.revision);
    const padding = request.settings?.padding ?? request.padding ?? 0;
    SubtreeSelectionResolver.assertPadding(padding);

    const tree = typeof request.snapshot.artwork === "string" ? SvgTreeParser.parse(request.snapshot.artwork) : request.snapshot.artwork;
    const extractionWarnings: SubtreeExtractionWarning[] = [];
    const semantic = SemanticTreeProjector.project({ artwork: tree, manifest: request.snapshot.manifest });
    const roots = LayeredExportPlanner.resolveRoots(tree, semantic, request.layerIds, extractionWarnings);
    const measurement = SubtreePresentationContext.measureSelection(tree, roots);
    const viewBox = SubtreeViewBox.createViewBox(tree.root, measurement, padding, extractionWarnings);

    const canvasPlan = RasterExportPlanner.plan({ bounds: { x: viewBox.minX, y: viewBox.minY, width: viewBox.width, height: viewBox.height } }, {
      ...LayeredExportPlanner.layeredSettings(request),
      padding: 0,
      background: { kind: "transparent" },
    });

    const warnings: LayeredExportWarning[] = extractionWarnings.map((warning) => ({
      code: warning.code,
      message: warning.message,
      layerId: roots[0]?.id ?? "",
    }));

    const items = LayeredExportSubsetFlattener.partition({
      tree,
      manifest: request.snapshot.manifest,
      semanticById: semantic.byId,
      roots,
      warnings,
    });

    const singles = items.filter((item): item is LayeredSingleRoot => item.kind === "single");

    const decomposedSingles = LayeredExportDecomposer.decomposeRoots({
      tree,
      manifest: request.snapshot.manifest,
      semanticById: semantic.byId,
      roots: singles,
      warnings,
    });

    const decomposed = LayeredExportPlanner.mergeSubsets(items, decomposedSingles);

    const idIndex = SubtreeSelectionResolver.indexElements(tree, extractionWarnings);
    const nodes = LayeredExportNodeMaterializer.materializeRoots({ nodes: decomposed, tree, viewBox, idIndex, warnings });
    const rasterCount = LayeredExportNodeMaterializer.countRasters(nodes);
    const estimatedMemoryBytes = LayeredExportMemoryEstimator.assertTotalWithinLimits({ width: canvasPlan.width, height: canvasPlan.height }, rasterCount);
    const compositeFragmentSvg = LayeredExportCompositeBuilder.buildComposite({ tree, roots, sharedViewBox: viewBox, idIndex, warnings: extractionWarnings });

    for (const warning of extractionWarnings) {
      if (!warnings.some((existing) => existing.code === warning.code && existing.message === warning.message)) {
        warnings.push({ code: warning.code, message: warning.message, layerId: roots[0]?.id ?? "" });
      }
    }

    return {
      revision: request.snapshot.revision,
      layerIds: roots.map((root) => root.id),
      canvas: {
        width: canvasPlan.width,
        height: canvasPlan.height,
        viewBox,
        scaleX: canvasPlan.width / viewBox.width,
        scaleY: canvasPlan.height / viewBox.height,
      },
      roots: nodes,
      warnings,
      viewBox,
      bounds: measurement.bounds,
      rasterCount,
      estimatedMemoryBytes,
      compositeFragmentSvg,
    };
  }

  private static resolveRoots(tree: SvgTree, semantic: SemanticTree, layerIds: readonly string[], warnings: SubtreeExtractionWarning[]): ResolvedLayer[]
  {
    if (layerIds.length > 0) {
      return SubtreeSelectionResolver.resolveSelection(tree, layerIds, warnings);
    }

    const roots = semantic.roots.map((root): ResolvedLayer => {
      const node = SvgNavigation.nodeAt(tree, root.path);

      if (node.kind !== "element") {
        throw new Error(`layered export root '${root.id}' is not an element`);
      }

      return { id: root.id, node, path: root.path };
    });

    if (roots.length === 0) {
      throw new Error("layered export needs at least one semantic layer");
    }

    return roots;
  }

  private static mergeSubsets(items: readonly LayeredRootItem[], decomposedSingles: readonly LayeredDecomposedNode[]): LayeredDecomposedNode[]
  {
    const decomposed: LayeredDecomposedNode[] = [];
    let cursor = 0;

    for (const item of items) {
      if (item.kind === "single") {
        const next = decomposedSingles[cursor];
        cursor += 1;

        if (next === undefined) {
          throw new Error("layered export decomposition diverged from the shared-ancestor partition");
        }

        decomposed.push(next);

        continue;
      }

      decomposed.push({
        kind: "raster",
        sourceLayerId: item.ancestorId,
        name: item.name,
        visible: item.visible,
        locked: item.locked,
        targetPath: item.ancestorPath,
        keepPaths: item.coverPaths,
        empty: false,
        fragmentIndex: 0,
        neutralizePaths: item.neutralizePaths,
      });
    }

    return decomposed;
  }

  private static layeredSettings(request: LayeredExportRequest)
  {
    return RasterSettingsResolver.effective({
      settings: request.settings,
      width: request.width,
      height: request.height,
      aspectLocked: request.aspectLocked,
      scalePreset: request.scalePreset,
      padding: request.padding,
      scale: request.scale,
    });
  }
}
