import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

import { FRAME_SVG_IMPORT_CONFIG } from "../Config/FrameSvgImportConfig";

export class SvgRasterWrapperDetector
{
  static isRasterOnly(root: SvgElement): boolean
  {
    const counts = { images: 0, vectors: 0 };
    SvgRasterWrapperDetector.count(root, counts);

    return counts.images > 0 && counts.vectors === 0;
  }

  private static count(element: SvgElement, counts: { images: number; vectors: number }): void
  {
    if (FRAME_SVG_IMPORT_CONFIG.nonRenderedContainers.has(element.name)) {
      return;
    }

    if (element.name === "image") {
      counts.images += 1;
    }

    if (FRAME_SVG_IMPORT_CONFIG.vectorElements.has(element.name)) {
      counts.vectors += 1;
    }

    for (const child of element.children) {
      if (child.kind === "element") {
        SvgRasterWrapperDetector.count(child, counts);
      }
    }
  }
}
