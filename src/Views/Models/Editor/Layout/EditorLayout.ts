import type { EditorLayoutPreference } from "@/Application/Preferences/Interfaces/EditorLayoutPreference";

import { EDITOR_LAYOUT_DEFAULTS } from "./Config/EditorLayoutDefaults";
import { EDITOR_LAYOUT_DEFAULT_VIEWPORT } from "./Config/EditorLayoutDefaultViewport";
import { EDITOR_LAYOUT_LIMITS } from "./Config/EditorLayoutLimits";
import type { EditorLayoutState } from "./Interfaces/EditorLayoutState";
import type { EditorViewport } from "./Interfaces/EditorViewport";

export class EditorLayout
{
  static panelPercentage(value: number): string
  {
    // react-resizable-panels v4 reads numbers as pixels and strings as percentages; stored sizes are percentages, so append %.
    return `${value}%`;
  }

  static clamp(layout: EditorLayoutState, viewport: EditorViewport = EDITOR_LAYOUT_DEFAULT_VIEWPORT): EditorLayoutState
  {
    const layoutWidth = EditorLayout.effectiveLayoutWidth(viewport.width);
    const layersMinimum = Math.max(EDITOR_LAYOUT_LIMITS.minimumLayersPercent, EditorLayout.percentageForPixels(EDITOR_LAYOUT_LIMITS.minimumLayersWidth, layoutWidth));
    const inspectorMinimum = Math.max(EDITOR_LAYOUT_LIMITS.minimumInspectorPercent, EditorLayout.percentageForPixels(EDITOR_LAYOUT_LIMITS.minimumInspectorWidth, layoutWidth));
    const centerMinimum = EditorLayout.percentageForPixels(EDITOR_LAYOUT_LIMITS.minimumCenterWidth, layoutWidth);
    const availableSideSpace = Math.max(0, 100 - centerMinimum);
    const requestedMinimumSideSpace = layersMinimum + inspectorMinimum;
    const minimumSideScale = requestedMinimumSideSpace > availableSideSpace && requestedMinimumSideSpace > 0 ? availableSideSpace / requestedMinimumSideSpace : 1;
    const effectiveLayersMinimum = layersMinimum * minimumSideScale;
    const effectiveInspectorMinimum = inspectorMinimum * minimumSideScale;
    const maximumRange = EDITOR_LAYOUT_LIMITS.maximumLayersPercent + EDITOR_LAYOUT_LIMITS.maximumInspectorPercent;
    const maximumSideScale = maximumRange > 0 ? Math.min(1, availableSideSpace / maximumRange) : 0;
    const layersMaximum = Math.max(effectiveLayersMinimum, EDITOR_LAYOUT_LIMITS.maximumLayersPercent * maximumSideScale);
    const inspectorMaximum = Math.max(effectiveInspectorMinimum, EDITOR_LAYOUT_LIMITS.maximumInspectorPercent * maximumSideScale);

    const layersSize = EditorLayout.clampValue(
      EditorLayout.finiteNumber(layout.layersSize, EDITOR_LAYOUT_DEFAULTS.layersSize),
      effectiveLayersMinimum,
      Math.max(effectiveLayersMinimum, layersMaximum),
    );

    const inspectorSize = EditorLayout.clampValue(
      EditorLayout.finiteNumber(layout.inspectorSize, EDITOR_LAYOUT_DEFAULTS.inspectorSize),
      effectiveInspectorMinimum,
      Math.max(effectiveInspectorMinimum, inspectorMaximum),
    );

    const layoutHeight = EditorLayout.effectiveLayoutHeight(viewport.height);
    const composerMinimum = Math.max(100 - EDITOR_LAYOUT_LIMITS.maximumPreviewPercent, EditorLayout.percentageForPixels(EDITOR_LAYOUT_LIMITS.minimumComposerHeight, layoutHeight));
    const previewMinimum = Math.max(EDITOR_LAYOUT_LIMITS.minimumPreviewPercent, EditorLayout.percentageForPixels(EDITOR_LAYOUT_LIMITS.minimumPreviewHeight, layoutHeight));
    const verticalMinimum = Math.min(previewMinimum, 100 - composerMinimum);
    const verticalMaximum = Math.max(verticalMinimum, Math.min(EDITOR_LAYOUT_LIMITS.maximumPreviewPercent, 100 - composerMinimum));
    const previewSize = EditorLayout.clampValue(EditorLayout.finiteNumber(layout.previewSize, EDITOR_LAYOUT_DEFAULTS.previewSize), verticalMinimum, verticalMaximum);

    return {
      layersSize,
      inspectorSize,
      previewSize,
    };
  }

  static decode(preference: EditorLayoutPreference | null, viewport: EditorViewport = EDITOR_LAYOUT_DEFAULT_VIEWPORT): EditorLayoutState
  {
    const panels = preference?.panels;

    const panel = (id: string): Readonly<Record<string, unknown>> => {
      const value = panels?.[id];

      return EditorLayout.isRecord(value) ? value : {};
    };

    const decoded: EditorLayoutState = {
      layersSize: EditorLayout.finiteNumber(panel("layers")["size"], EDITOR_LAYOUT_DEFAULTS.layersSize),
      inspectorSize: EditorLayout.finiteNumber(panel("inspector")["size"], EDITOR_LAYOUT_DEFAULTS.inspectorSize),
      previewSize: EditorLayout.finiteNumber(panel("preview")["size"], EDITOR_LAYOUT_DEFAULTS.previewSize),
    };

    // Ignore `collapsed` from older stored preferences but still read sibling sizes, so an upgrade cannot hide a pane.
    return EditorLayout.clamp(decoded, viewport);
  }

  static encode(layout: EditorLayoutState): EditorLayoutPreference
  {
    return {
      panels: {
        layers: { size: layout.layersSize },
        inspector: { size: layout.inspectorSize },
        preview: { size: layout.previewSize },
      },
    };
  }

  static same(left: EditorLayoutState, right: EditorLayoutState): boolean
  {
    return (
      left.layersSize === right.layersSize
      && left.inspectorSize === right.inspectorSize
      && left.previewSize === right.previewSize
    );
  }

  private static isRecord(value: unknown): value is Readonly<Record<string, unknown>>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  private static finiteNumber(value: unknown, fallback: number): number
  {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
  }

  private static clampValue(value: number, minimum: number, maximum: number): number
  {
    return Math.min(maximum, Math.max(minimum, value));
  }

  private static percentageForPixels(pixels: number, viewport: number): number
  {
    return viewport > 0 ? (pixels / viewport) * 100 : 0;
  }

  private static effectiveLayoutWidth(viewportWidth: number): number
  {
    const width = viewportWidth > 0 ? viewportWidth : EDITOR_LAYOUT_DEFAULT_VIEWPORT.width;

    return Math.max(width, EDITOR_LAYOUT_LIMITS.minimumEditorWidth);
  }

  private static effectiveLayoutHeight(viewportHeight: number): number
  {
    const height = viewportHeight > 0 ? viewportHeight : EDITOR_LAYOUT_DEFAULT_VIEWPORT.height;

    return Math.max(height, EDITOR_LAYOUT_LIMITS.minimumPreviewHeight + EDITOR_LAYOUT_LIMITS.minimumComposerHeight);
  }
}
