import type { Frame } from "@/Domain/Project/Interfaces/Frame";
import type { SortingLayer } from "@/Domain/Sorting/Interfaces/SortingLayer";

import { DrawingRasterVariant } from "../../Drawing/Models/DrawingRasterVariant";
import { FramePaintCache } from "./FramePaintCache";
import type { CanvasFrameView } from "./Interfaces/CanvasFrameView";

export class DeferredFrameView
{
  static of(input: {
    readonly frame: Frame;
    readonly active: boolean;
    readonly paint: FramePaintCache;
    readonly sortingLayers: readonly SortingLayer[];
    readonly sketch: { readonly layerId: string; readonly opacity: number } | null;
  }): CanvasFrameView
  {
    const { frame, paint, sortingLayers, sketch } = input;
    let built: string | undefined;

    const build = (): string => {
      const markup = paint.markup(frame.content, sortingLayers);

      return sketch === null ? markup : DrawingRasterVariant.hideLayer(markup, sketch.layerId);
    };

    return {
      id: frame.id,
      name: frame.name,
      rect: frame.rect,
      background: frame.background,
      active: input.active,
      get artwork(): string
      {
        built ??= build();

        return built;
      },
      get artworkReady(): boolean
      {
        return built !== undefined || (sketch === null && paint.has(frame.content, sortingLayers));
      },
      ...(sketch === null ? {} : { opacity: sketch.opacity }),
    };
  }
}
