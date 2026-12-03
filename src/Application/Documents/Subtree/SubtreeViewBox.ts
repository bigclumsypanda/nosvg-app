import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { BoundsMeasurement } from "@/Domain/Geometry/Interfaces/BoundsMeasurement";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { DEFAULT_EMPTY_VIEWBOX, DEFAULT_NUMBER_PRECISION } from "../Config/SubtreeExtractionConfig";
import type { SubtreeExtractionWarning } from "../Interfaces/SubtreeExtractionWarning";

export class SubtreeViewBox
{
  static createViewBox(root: SvgElement, measurement: BoundsMeasurement, padding: number, warnings: SubtreeExtractionWarning[]): ViewBox
  {
    if (measurement.bounds !== null) {
      const fitted = BoundsMeasure.fitForExport(measurement.bounds, padding);

      return SubtreeViewBox.positiveViewBox(fitted);
    }

    const sourceViewBox = SubtreeViewBox.parseViewBox(SvgNavigation.getAttribute(root, "viewBox"));

    if (sourceViewBox !== null) {
      return sourceViewBox;
    }

    warnings.push({
      code: "viewbox.fallback",
      message: "selected content has no measurable bounds and the source has no valid viewBox",
    });

    return DEFAULT_EMPTY_VIEWBOX;
  }

  static parseViewBox(value: string | undefined): ViewBox | null
  {
    if (value === undefined) {
      return null;
    }

    const numbers = value.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)?.map(Number);

    if (numbers === undefined || numbers.length !== 4 || !numbers.every(Number.isFinite)) {
      return null;
    }

    const [minX, minY, width, height] = numbers;

    if (width === undefined || height === undefined || width <= 0 || height <= 0) {
      return null;
    }

    return { minX: minX!, minY: minY!, width, height };
  }

  static formatViewBox(viewBox: ViewBox): string
  {
    return [viewBox.minX, viewBox.minY, viewBox.width, viewBox.height]
      .map((value) => SubtreeViewBox.formatNumber(value))
      .join(" ");
  }

  private static positiveViewBox(rect: Rect): ViewBox
  {
    const width = rect.width > 0 ? rect.width : 1;
    const height = rect.height > 0 ? rect.height : 1;

    return {
      minX: rect.x - (width - rect.width) / 2,
      minY: rect.y - (height - rect.height) / 2,
      width,
      height,
    };
  }

  private static formatNumber(value: number): string
  {
    if (!Number.isFinite(value)) {
      return "0";
    }

    const rounded = Number(value.toPrecision(DEFAULT_NUMBER_PRECISION));

    return Object.is(rounded, -0) ? "0" : String(rounded);
  }
}
