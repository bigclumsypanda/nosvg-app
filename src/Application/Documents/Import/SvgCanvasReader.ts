import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { ALIGNMENTS, DEFAULT_CANVAS_SIZE, DEFAULT_PRESERVE_ASPECT_RATIO, MAX_U32, SUPPORTED_UNITS } from "../Config/SvgImportConfig";
import type { CanvasResult } from "../Interfaces/CanvasResult";
import type { ParsedLength } from "../Interfaces/ParsedLength";

export class SvgCanvasReader
{
  static canvasFromSvg(root: SvgElement): CanvasResult
  {
    const warnings: string[] = [];
    const viewBoxValue = SvgNavigation.getAttribute(root, "viewBox");
    const viewBoxNumbers = SvgCanvasReader.parseViewBox(viewBoxValue);
    const width = SvgCanvasReader.parseLength(SvgNavigation.getAttribute(root, "width"));
    const height = SvgCanvasReader.parseLength(SvgNavigation.getAttribute(root, "height"));
    SvgCanvasReader.warnForInvalidLength(root, "width", width, warnings);
    SvgCanvasReader.warnForInvalidLength(root, "height", height, warnings);

    const viewBox: ViewBox = viewBoxNumbers ?? {
      minX: 0,
      minY: 0,
      width: width?.value ?? DEFAULT_CANVAS_SIZE,
      height: height?.value ?? DEFAULT_CANVAS_SIZE,
    };

    if (viewBoxNumbers === null && viewBoxValue !== undefined) {
      warnings.push("root viewBox was invalid; canvas bounds were inferred from width and height");
    }

    const preferredWidth = SvgCanvasReader.preferredDimension(width?.value ?? viewBox.width, "width", warnings);
    const preferredHeight = SvgCanvasReader.preferredDimension(height?.value ?? viewBox.height, "height", warnings);
    const preserveAspectRatio = SvgNavigation.getAttribute(root, "preserveAspectRatio");
    const normalizedAspectRatio = SvgCanvasReader.normalizePreserveAspectRatio(preserveAspectRatio);

    if (preserveAspectRatio !== undefined && !SvgCanvasReader.isPreserveAspectRatio(preserveAspectRatio)) {
      warnings.push("invalid preserveAspectRatio was replaced with xMidYMid meet");
    }

    return {
      canvas: {
        viewBox,
        width: preferredWidth,
        height: preferredHeight,
        preserveAspectRatio: normalizedAspectRatio,
        units: width?.unit ?? height?.unit ?? "px",
      },
      warnings,
    };
  }

  static normalizeRootAttributes(root: SvgElement, canvas: NoSvgManifest["canvas"]): SvgElement
  {
    const viewBox = SvgNavigation.getAttribute(root, "viewBox");
    const preserveAspectRatio = SvgNavigation.getAttribute(root, "preserveAspectRatio");
    let attrs = root.attrs;

    if (viewBox !== undefined && SvgCanvasReader.parseViewBox(viewBox) === null) {
      attrs = attrs.filter(([name]) => name !== "viewBox");
    }

    if (preserveAspectRatio !== undefined && preserveAspectRatio !== canvas.preserveAspectRatio) {
      attrs = attrs.map(([name, value]) => name === "preserveAspectRatio" ? ([name, canvas.preserveAspectRatio] as const) : ([name, value] as const));
    }

    return { ...root, attrs };
  }

  private static warnForInvalidLength(root: SvgElement, attribute: "width" | "height", parsed: ParsedLength | null, warnings: string[]): void
  {
    const value = SvgNavigation.getAttribute(root, attribute);

    if (value !== undefined && parsed === null) {
      warnings.push(`root ${attribute} was invalid or used an unsupported unit; canvas bounds were inferred`);
    }
  }

  private static parseViewBox(value: string | undefined): ViewBox | null
  {
    if (value === undefined) {
      return null;
    }

    const values = value
      .trim()
      .split(/[\s,]+/)
      .map((part) => Number(part));

    if (values.length !== 4 || values.some((part) => !Number.isFinite(part))) {
      return null;
    }

    const [minX, minY, width, height] = values;

    if (minX === undefined || minY === undefined || width === undefined || height === undefined) {
      return null;
    }

    if (width <= 0 || height <= 0) {
      return null;
    }

    return { minX, minY, width, height };
  }

  private static parseLength(value: string | undefined): ParsedLength | null
  {
    if (value === undefined) {
      return null;
    }

    const match = value.match(/^\s*([+-]?(?:\d+\.?\d*|\.\d+))\s*(px|mm|cm|in|pt|pc|%)?\s*$/i);

    if (match === null) {
      return null;
    }

    const numeric = Number(match[1]);
    const unit = match[2]?.toLowerCase();

    if (
      !Number.isFinite(numeric)
      || numeric <= 0
      || (unit !== undefined && !SUPPORTED_UNITS.has(unit))
    ) {
      return null;
    }

    return { value: numeric, unit };
  }

  private static preferredDimension(value: number, axis: string, warnings: string[]): number
  {
    const rounded = Math.round(value);
    const clamped = Math.max(1, Math.min(MAX_U32, rounded));

    if (clamped !== value) {
      warnings.push(`${axis} canvas preference was rounded or bounded for the document format`);
    }

    return clamped;
  }

  private static isPreserveAspectRatio(value: string | undefined): boolean
  {
    if (value === undefined) {
      return true;
    }

    if (value === "none") {
      return true;
    }

    const [alignment, mode] = value.trim().split(/\s+/);

    return (
      ALIGNMENTS.has(alignment ?? "") && (mode === undefined || mode === "meet" || mode === "slice")
    );
  }

  private static normalizePreserveAspectRatio(value: string | undefined): string
  {
    if (value === undefined) {
      return DEFAULT_PRESERVE_ASPECT_RATIO;
    }

    if (value === "none") {
      return value;
    }

    const normalized = value.trim().split(/\s+/).join(" ");

    return SvgCanvasReader.isPreserveAspectRatio(normalized) ? normalized : DEFAULT_PRESERVE_ASPECT_RATIO;
  }
}
