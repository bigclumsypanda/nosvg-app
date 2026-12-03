import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { SubtreeTreeWalker } from "./SubtreeTreeWalker";

export class SubtreeOutputMetrics
{
  static hasUnsupportedEffectBounds(nodes: readonly SvgElement[]): boolean
  {
    return nodes.some((node) => {
      let found = false;

      SubtreeTreeWalker.visitElements(node, [], (element) => {
        if (element.name === "marker" || element.name === "filter") {
          found = true;
        }
      });

      return found;
    });
  }

  static utf8ByteLength(value: string): number
  {
    return new TextEncoder().encode(value).byteLength;
  }
}
