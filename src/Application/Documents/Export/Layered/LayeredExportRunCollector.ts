import type { LayeredRunCollection, LayeredRunItem } from "@/Application/Documents/Interfaces/LayeredExportDecomposition";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { ChildPath } from "@/Domain/Transactions/SvgTree/Types/ChildPath";

import { LayeredExportFlattenGuard } from "./LayeredExportFlattenGuard";

export class LayeredExportRunCollector
{
  static collect(element: SvgElement, path: ChildPath): LayeredRunCollection
  {
    const items: LayeredRunItem[] = [];
    const flattenReason = LayeredExportRunCollector.collectChildren(element, path, items);

    if (flattenReason !== null) {
      return { items: [], flattenReason };
    }

    return { items: LayeredExportRunCollector.mergeOwned(items), flattenReason: null };
  }

  private static collectChildren(element: SvgElement, path: ChildPath, items: LayeredRunItem[]): string | null
  {
    for (let index = 0; index < element.children.length; index += 1) {
      const child = element.children[index];

      if (child?.kind !== "element") {
        continue;
      }

      const childPath = [...path, index];

      if (SvgNavigation.getAttribute(child, "data-nosvg-id") !== undefined) {
        const id = SvgNavigation.getAttribute(child, "data-nosvg-id")!;

        items.push({ kind: "child", layerId: id, path: childPath });

        continue;
      }

      if (!LayeredExportRunCollector.containsManaged(child)) {
        items.push({ kind: "owned", keepPaths: [childPath] });

        continue;
      }

      const reason = LayeredExportFlattenGuard.sensitiveReason(child);

      if (reason !== null) {
        return reason;
      }

      const nested = LayeredExportRunCollector.collectChildren(child, childPath, items);

      if (nested !== null) {
        return nested;
      }
    }

    return null;
  }

  private static containsManaged(element: SvgElement): boolean
  {
    for (const child of element.children) {
      if (child.kind !== "element") {
        continue;
      }

      if (SvgNavigation.getAttribute(child, "data-nosvg-id") !== undefined) {
        return true;
      }

      if (LayeredExportRunCollector.containsManaged(child)) {
        return true;
      }
    }

    return false;
  }

  private static mergeOwned(items: readonly LayeredRunItem[]): LayeredRunItem[]
  {
    const merged: LayeredRunItem[] = [];

    for (const item of items) {
      const previous = merged[merged.length - 1];

      if (item.kind === "owned" && previous?.kind === "owned") {
        merged[merged.length - 1] = { kind: "owned", keepPaths: [...previous.keepPaths, ...item.keepPaths] };

        continue;
      }

      merged.push(item);
    }

    return merged;
  }
}
