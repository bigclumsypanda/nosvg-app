import { SubtreePresentationContext } from "@/Application/Documents/Subtree/SubtreePresentationContext";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export class LayeredExportFlattenGuard
{
  static sensitiveReason(node: SvgElement): string | null
  {
    const blend = LayeredExportFlattenGuard.presentationValue(node, "mix-blend-mode");

    if (blend !== undefined && blend !== "normal") {
      return `mix-blend-mode '${blend}' requires combined group compositing`;
    }

    const isolation = LayeredExportFlattenGuard.presentationValue(node, "isolation");

    if (isolation === "isolate") {
      return "isolated group compositing cannot be split across layers";
    }

    const opacity = LayeredExportFlattenGuard.presentationValue(node, "opacity");

    if (opacity !== undefined && !LayeredExportFlattenGuard.isOpaque(opacity)) {
      return `group opacity '${opacity}' cannot be split across overlapping layers`;
    }

    const filter = LayeredExportFlattenGuard.presentationValue(node, "filter");

    if (filter !== undefined && filter !== "none") {
      return "group filters depend on the combined child result";
    }

    const mask = LayeredExportFlattenGuard.presentationValue(node, "mask");

    if (mask !== undefined && mask !== "none") {
      return "group masks apply to the combined child result";
    }

    const clipPath = LayeredExportFlattenGuard.presentationValue(node, "clip-path");

    if (clipPath !== undefined && clipPath !== "none") {
      return "group clipping applies to the combined child result";
    }

    return null;
  }

  private static presentationValue(node: SvgElement, property: string): string | undefined
  {
    return SubtreePresentationContext.presentationValue(node, property);
  }

  private static isOpaque(value: string): boolean
  {
    const parsed = Number(value);

    return Number.isFinite(parsed) && parsed >= 1;
  }
}
