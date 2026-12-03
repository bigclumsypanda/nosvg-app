import type { DocumentState } from "@/Domain/Transactions/Operations/Interfaces/DocumentState";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

export class HistoryBytes
{
  static stateDelta(before: DocumentState, after: DocumentState): number
  {
    let total = HistoryBytes.treeDelta(before.artwork, after.artwork);
    total += HistoryBytes.valueDeltaBytes(before.manifest, after.manifest);

    if (before.preview !== after.preview) {
      total += (before.preview?.byteLength ?? 0) + (after.preview?.byteLength ?? 0);
    }

    total += HistoryBytes.valueDeltaBytes(before.references, after.references);

    return total;
  }

  private static treeDelta(before: SvgTree, after: SvgTree): number
  {
    return HistoryBytes.nodeDelta(before.root, after.root);
  }

  private static nodeDelta(before: SvgNode, after: SvgNode): number
  {
    if (before === after) {
      return 0;
    }

    if (before.kind !== after.kind) {
      return HistoryBytes.subtreeApproxBytes(before) + HistoryBytes.subtreeApproxBytes(after);
    }

    switch (before.kind) {
      case "text":
      case "comment":
        return SvgNavigation.approxNodeBytes(before) + SvgNavigation.approxNodeBytes(after);

      case "element": {
        if (after.kind !== "element") {
          return HistoryBytes.subtreeApproxBytes(before) + HistoryBytes.subtreeApproxBytes(after);
        }

        let total = SvgNavigation.approxNodeBytes(before) + SvgNavigation.approxNodeBytes(after);
        const count = Math.max(before.children.length, after.children.length);

        for (let index = 0; index < count; index++) {
          const beforeChild = before.children[index];
          const afterChild = after.children[index];

          if (beforeChild === undefined) {
            total += HistoryBytes.subtreeApproxBytes(afterChild!);
          } else if (afterChild === undefined) {
            total += HistoryBytes.subtreeApproxBytes(beforeChild);
          } else {
            total += HistoryBytes.nodeDelta(beforeChild, afterChild);
          }
        }

        return total;
      }
    }
  }

  private static subtreeApproxBytes(node: SvgNode): number
  {
    let total = SvgNavigation.approxNodeBytes(node);

    if (node.kind === "element") {
      for (const child of node.children) {
        total += HistoryBytes.subtreeApproxBytes(child);
      }
    }

    return total;
  }

  private static valueDeltaBytes(before: unknown, after: unknown): number
  {
    if (before === after) {
      return 0;
    }

    if (
      typeof before !== "object"
      || typeof after !== "object"
      || before === null
      || after === null
    ) {
      return HistoryBytes.jsonBytes(before) + HistoryBytes.jsonBytes(after);
    }

    const beforeArray = Array.isArray(before);
    const afterArray = Array.isArray(after);

    if (beforeArray || afterArray) {
      const beforeList = beforeArray ? (before as unknown[]) : [];
      const afterList = afterArray ? (after as unknown[]) : [];
      const count = Math.max(beforeList.length, afterList.length);
      let total = 0;

      for (let index = 0; index < count; index++) {
        total += HistoryBytes.valueDeltaBytes(beforeList[index], afterList[index]);
      }

      return total;
    }

    const beforeRecord = before as Record<string, unknown>;
    const afterRecord = after as Record<string, unknown>;
    const keys = new Set([...Object.keys(beforeRecord), ...Object.keys(afterRecord)]);
    let total = 0;

    for (const key of keys) {
      total += HistoryBytes.valueDeltaBytes(beforeRecord[key], afterRecord[key]);
    }

    return total;
  }

  private static jsonBytes(value: unknown): number
  {
    if (value === undefined) {
      return 0;
    }

    return JSON.stringify(value)?.length ?? 0;
  }
}
